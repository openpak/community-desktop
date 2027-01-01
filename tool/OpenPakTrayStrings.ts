// SPDX-License-Identifier: AGPL-3.0-or-later
import {getNativeLocale} from '@electron/main/MainI18n';

interface TrayStrings {
	updates: string;
	dms: string;
	read: string;
	question: string;
	detail: string;
	keep: string;
	quit: string;
	cancel: string;
}

const strings: Record<string, TrayStrings> = {
	en: {
		updates: 'Updates', dms: 'Direct Messages', read: 'Mark All Inbox Read',
		question: 'Keep OpenPak Community running?',
		detail: 'Closing the window will hide it. Use the OpenPak tray icon to return or quit. You can change this in Desktop settings.',
		keep: 'Keep running', quit: 'Quit now', cancel: 'Cancel',
	},
	de: {
		updates: 'Neuigkeiten', dms: 'Direktnachrichten', read: 'Alle Nachrichten im Posteingang als gelesen markieren',
		question: 'OpenPak Community im Hintergrund weiterlaufen lassen?',
		detail: 'Beim Schließen wird das Fenster ausgeblendet. Über das OpenPak-Symbol im Infobereich kannst du es wieder öffnen oder die App beenden. Das lässt sich in den Desktop-Einstellungen ändern.',
		keep: 'Weiterlaufen lassen', quit: 'Jetzt beenden', cancel: 'Abbrechen',
	},
	es: {
		updates: 'Novedades', dms: 'Mensajes directos', read: 'Marcar toda la bandeja de entrada como leída',
		question: '¿Mantener OpenPak Community en segundo plano?',
		detail: 'Al cerrar la ventana, se ocultará. Usa el icono de OpenPak en la bandeja del sistema para volver o salir. Puedes cambiar esta opción en los ajustes de escritorio.',
		keep: 'Mantener en segundo plano', quit: 'Salir ahora', cancel: 'Cancelar',
	},
	fr: {
		updates: 'Actualités', dms: 'Messages privés', read: 'Marquer toute la boîte de réception comme lue',
		question: 'Garder OpenPak Community en arrière-plan ?',
		detail: 'La fenêtre sera masquée à la fermeture. Utilisez l’icône OpenPak dans la zone de notification pour revenir ou quitter. Vous pouvez modifier ce choix dans les paramètres du bureau.',
		keep: 'Garder en arrière-plan', quit: 'Quitter maintenant', cancel: 'Annuler',
	},
	it: {
		updates: 'Novità', dms: 'Messaggi diretti', read: 'Segna tutti i messaggi in arrivo come letti',
		question: 'Lasciare OpenPak Community in esecuzione?',
		detail: 'Quando chiudi la finestra, questa verrà nascosta. Usa l’icona di OpenPak nell’area di notifica per tornare o uscire. Puoi cambiare questa opzione nelle impostazioni desktop.',
		keep: 'Lascia in esecuzione', quit: 'Esci ora', cancel: 'Annulla',
	},
	ja: {
		updates: 'お知らせ', dms: 'ダイレクトメッセージ', read: '受信トレイをすべて既読にする',
		question: 'OpenPak Community をバックグラウンドで実行しますか？',
		detail: 'ウィンドウを閉じると非表示になります。トレイの OpenPak アイコンから再表示または終了できます。この設定はデスクトップ設定で変更できます。',
		keep: '実行を続ける', quit: '今すぐ終了', cancel: 'キャンセル',
	},
	ko: {
		updates: '새 소식', dms: '다이렉트 메시지', read: '받은 메시지 모두 읽음으로 표시',
		question: 'OpenPak Community를 백그라운드에서 계속 실행할까요?',
		detail: '창을 닫으면 숨겨집니다. 시스템 트레이의 OpenPak 아이콘으로 창을 다시 열거나 앱을 종료할 수 있습니다. 데스크톱 설정에서 변경할 수 있습니다.',
		keep: '계속 실행', quit: '지금 종료', cancel: '취소',
	},
	nl: {
		updates: 'Nieuws', dms: 'Privéberichten', read: 'Alles in de inbox als gelezen markeren',
		question: 'OpenPak Community op de achtergrond laten draaien?',
		detail: 'Als je het venster sluit, wordt het verborgen. Gebruik het OpenPak-pictogram in het systeemvak om terug te keren of af te sluiten. Je kunt dit wijzigen in de bureaubladinstellingen.',
		keep: 'Laten draaien', quit: 'Nu afsluiten', cancel: 'Annuleren',
	},
	pl: {
		updates: 'Aktualności', dms: 'Wiadomości prywatne', read: 'Oznacz wszystkie odebrane wiadomości jako przeczytane',
		question: 'Pozostawić OpenPak Community w tle?',
		detail: 'Po zamknięciu okno zostanie ukryte. Użyj ikony OpenPak w zasobniku systemowym, aby wrócić lub zakończyć działanie aplikacji. Możesz to zmienić w ustawieniach pulpitu.',
		keep: 'Pozostaw w tle', quit: 'Zakończ teraz', cancel: 'Anuluj',
	},
	pt: {
		updates: 'Novidades', dms: 'Mensagens diretas', read: 'Marcar todas as mensagens recebidas como lidas',
		question: 'Manter o OpenPak Community em segundo plano?',
		detail: 'Ao fechar a janela, esta fica oculta. Use o ícone do OpenPak na área de notificação para voltar ou sair. Pode alterar esta opção nas definições do ambiente de trabalho.',
		keep: 'Manter em segundo plano', quit: 'Sair agora', cancel: 'Cancelar',
	},
	ru: {
		updates: 'Новости', dms: 'Личные сообщения', read: 'Отметить все входящие как прочитанные',
		question: 'Оставить OpenPak Community работать в фоне?',
		detail: 'При закрытии окно будет скрыто. Чтобы вернуться или выйти, нажмите на значок OpenPak в области уведомлений. Этот параметр можно изменить в настройках приложения для ПК.',
		keep: 'Оставить в фоне', quit: 'Выйти сейчас', cancel: 'Отмена',
	},
};

// Read on each menu rebuild and close attempt, including after a language change.
export function openPakTrayStrings(): TrayStrings {
	const language = getNativeLocale().split('-')[0].toLowerCase();
	return strings[language] ?? strings.en;
}
