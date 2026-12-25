// Läuft in der Seite. Unter Windows können Eingabefelder nach alert()/confirm()
// in Electron den Fokus verlieren, daher werden native Dialoge verwendet.
window.alert = (message) => window.desktop.alert(String(message));
window.confirm = (message) => window.desktop.confirm(String(message));
