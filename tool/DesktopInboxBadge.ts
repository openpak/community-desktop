import Accounts from '@app/features/auth/state/Accounts';
import Authentication from '@app/features/auth/state/Authentication';
import RuntimeConfig from '@app/features/app/state/RuntimeConfig';
import Channels from '@app/features/channel/state/Channels';
import GatewaySessions from '@app/features/gateway/transport/GatewaySessionPool';
import GuildMatureContentAgree from '@app/features/guild/state/GuildMatureContentAgree';
import Permission from '@app/features/permissions/state/Permission';
import LocalPresence from '@app/features/presence/state/LocalPresence';
import {bulkAckEntries} from '@app/features/read_state/commands/ReadStateCommands';
import ReadStates from '@app/features/read_state/state/ReadStates';
import Relationships from '@app/features/relationship/state/Relationships';
import StreamerMode from '@app/features/streamer_mode/state/StreamerMode';
import ThreadMemberships from '@app/features/threads/state/ThreadMemberships';
import {isThreadMuted} from '@app/features/threads/utils/ThreadNotificationUtils';
import Notification from '@app/features/ui/state/Notification';
import UserGuildSettings from '@app/features/user/state/UserGuildSettings';
import {Permissions} from '@fluxer/constants/src/ChannelConstants';
import {StatusTypes} from '@fluxer/constants/src/StatusConstants';
import {RelationshipTypes} from '@fluxer/constants/src/UserConstants';
import {reaction} from 'mobx';

// This is the OS indicator only. Leave in-app unread counts and read cursors alone.
function showDot(): boolean {
	const connection = GatewaySessions.foregroundConnection;
	if (!Authentication.isAuthenticated || !Authentication.currentUserId || Accounts.isLoading ||
		!Accounts.currentAccountKey || connection.foregroundAccountKey !== Accounts.currentAccountKey ||
		!connection.isReady || !connection.isConnected || !Notification.browserNotificationsEnabled ||
		!Notification.unreadMessageBadgeEnabled || StreamerMode.shouldDisableNotifications ||
		LocalPresence.getStatus() === StatusTypes.DND) return false;

	if (!RuntimeConfig.friendsDisabled && Relationships.getRelationships().some(
		relationship => relationship.type === RelationshipTypes.INCOMING_REQUEST,
	)) return true;

	// Subscribe even when there are no channels yet. A first DM creates a new entry.
	void ReadStates.version;
	return ReadStates.getChannelIds().some(eligible);
}

function eligible(id: string): boolean {
	const hasUnread = ReadStates.hasUnread(id);
	const hasMentions = ReadStates.getMentionCount(id) > 0;
	if (!hasUnread && !hasMentions) return false;
	const channel = Channels.getChannel(id);
	if (!channel || UserGuildSettings.isMutedAtAnyLevel(channel.guildId ?? null, id)) return false;
	if (channel.isPrivate()) {
		if (RuntimeConfig.directMessagesDisabled || channel.isPersonalNotes()) return false;
		const peer = channel.getRecipientId();
		if (channel.isDM() && (!peer || Relationships.isBlocked(peer))) return false;
	} else {
		if (!channel.guildId || !Permission.can(Permissions.VIEW_CHANNEL, channel)) return false;
		if (channel.isThread() && (!ThreadMemberships.isMember(id) || isThreadMuted(channel))) return false;
	}
	if (GuildMatureContentAgree.shouldShowGate({channelId: id, guildId: channel.guildId ?? null})) return false;
	return UserGuildSettings.shouldShowChannelInUnreadInbox(
		{id, guildId: channel.guildId ?? undefined, parentId: channel.parentId ?? undefined, type: channel.type},
		{hasUnread, hasMentions},
	);
}

function cursor(id: string) {
	return ReadStates.lastMessageId(id) ?? Channels.getChannel(id)?.lastMessageId;
}

// Freeze the selection before opening the dialog. A later message, remote read,
// mute or permission change can only remove an entry from this operation.
export function prepareDesktopRead(ids: Array<string>, stillCurrent: () => boolean) {
	const entries = ids.filter(eligible).flatMap(channelId => {
		const messageId = cursor(channelId);
		return messageId ? [{channelId, messageId}] : [];
	});
	if (!entries.length) return null;
	return async () => {
		// Stay within one Fluxer bulk request so we can recheck between flushes.
		for (let i = 0; i < entries.length; i += 100) {
			if (!stillCurrent()) return;
			const batch = entries.slice(i, i + 100).filter(({channelId, messageId}) =>
				eligible(channelId) && cursor(channelId) === messageId,
			);
			if (batch.length) await bulkAckEntries(batch);
		}
	};
}

export function observeDesktopInbox(setBadge: (badge: number) => void): () => void {
	const stop = reaction(showDot, visible => setBadge(visible ? -1 : 0), {
		fireImmediately: true, name: 'OpenPakDesktopInbox',
	});
	return () => {
		stop();
		setBadge(0);
	};
}
