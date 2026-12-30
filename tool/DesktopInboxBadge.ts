import Accounts from '@app/features/auth/state/Accounts';
import Authentication from '@app/features/auth/state/Authentication';
import RuntimeConfig from '@app/features/app/state/RuntimeConfig';
import Channels from '@app/features/channel/state/Channels';
import GatewaySessions from '@app/features/gateway/transport/GatewaySessionPool';
import GuildMatureContentAgree from '@app/features/guild/state/GuildMatureContentAgree';
import Permission from '@app/features/permissions/state/Permission';
import LocalPresence from '@app/features/presence/state/LocalPresence';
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
	for (const id of ReadStates.getChannelIds()) {
		const hasUnread = ReadStates.hasUnread(id);
		const hasMentions = ReadStates.getMentionCount(id) > 0;
		if (!hasUnread && !hasMentions) continue;
		const channel = Channels.getChannel(id);
		if (!channel || UserGuildSettings.isMutedAtAnyLevel(channel.guildId ?? null, id)) continue;
		if (channel.isPrivate()) {
			if (RuntimeConfig.directMessagesDisabled || channel.isPersonalNotes()) continue;
			const peer = channel.getRecipientId();
			if (channel.isDM() && (!peer || Relationships.isBlocked(peer))) continue;
		} else {
			if (!channel.guildId || !Permission.can(Permissions.VIEW_CHANNEL, channel)) continue;
			if (channel.isThread() && (!ThreadMemberships.isMember(id) || isThreadMuted(channel))) continue;
		}
		if (GuildMatureContentAgree.shouldShowGate({channelId: id, guildId: channel.guildId ?? null})) continue;
		if (UserGuildSettings.shouldShowChannelInUnreadInbox(
			{id, guildId: channel.guildId ?? undefined, parentId: channel.parentId ?? undefined, type: channel.type},
			{hasUnread, hasMentions},
		)) return true;
	}
	return false;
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
