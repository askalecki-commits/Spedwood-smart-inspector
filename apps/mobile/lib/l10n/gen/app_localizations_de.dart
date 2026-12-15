// ignore: unused_import
import 'package:intl/intl.dart' as intl;

import 'app_localizations.dart';

// ignore_for_file: type=lint

/// The translations for German (`de`).
class AppLocalizationsDe extends AppLocalizations {
  AppLocalizationsDe([String locale = 'de']) : super(locale);

  @override
  String get appTitle => 'SPEDWOOD Inspektor';

  @override
  String get email => 'E-Mail';

  @override
  String get password => 'Passwort';

  @override
  String get signIn => 'Anmelden';

  @override
  String get signOut => 'Abmelden';

  @override
  String get loginFailed => 'Ungültige E-Mail oder Passwort.';

  @override
  String get noOrganization =>
      'Dieses Konto ist keinem Unternehmen zugeordnet. Wenden Sie sich an den Administrator.';

  @override
  String get myWalks => 'Meine Rundgänge';

  @override
  String get noWalks => 'Keine Rundgänge in den nächsten 24 h geplant.';

  @override
  String get syncNow => 'Jetzt synchronisieren';

  @override
  String lastSync(String time) {
    return 'Letzte Synchronisierung: $time';
  }

  @override
  String get never => 'nie';

  @override
  String pendingItems(int count) {
    return 'Zum Hochladen: $count';
  }

  @override
  String get offline => 'Offline – Daten werden auf dem Gerät gespeichert';

  @override
  String due(String from, String to) {
    return 'Fällig: $from – $to';
  }

  @override
  String progress(int done, int total) {
    return '$done von $total Punkten';
  }

  @override
  String get scanPoint => 'QR-Code des Punkts scannen';

  @override
  String get scanHint =>
      'Richten Sie die Kamera auf den QR-Code des Kontrollpunkts. Codes können nicht aus der Galerie geladen werden.';

  @override
  String get unknownCode =>
      'Unbekannter Code – kein Kontrollpunkt dieses Unternehmens.';

  @override
  String notInWalk(String code) {
    return 'Punkt $code gehört nicht zu diesem Rundgang.';
  }

  @override
  String wrongOrder(String code) {
    return 'Diese Route erfordert eine Reihenfolge. Nächster Punkt: $code.';
  }

  @override
  String alreadyDone(String code) {
    return 'Punkt $code wurde in diesem Rundgang bereits geprüft.';
  }

  @override
  String get cameraDenied =>
      'Kein Kamerazugriff. Erlauben Sie die Kamera in den Telefoneinstellungen.';

  @override
  String get statusOk => 'OK';

  @override
  String get statusNok => 'NOK';

  @override
  String get statusNa => 'Entfällt';

  @override
  String get statusNeedsRepair => 'Reparatur nötig';

  @override
  String get statusCritical => 'Kritische Gefahr';

  @override
  String get skipPoint => 'Punkt überspringen';

  @override
  String get skipReason => 'Grund (z. B. kein Zugang)';

  @override
  String get naReason => 'Begründung für „entfällt”';

  @override
  String get comment => 'Kommentar';

  @override
  String get takePhoto => 'Foto aufnehmen';

  @override
  String photos(int count) {
    return 'Fotos: $count';
  }

  @override
  String get saveResult => 'Ergebnis speichern';

  @override
  String get resultSaved =>
      'Auf dem Gerät gespeichert. Wird automatisch hochgeladen.';

  @override
  String get finishWalk => 'Rundgang beenden';

  @override
  String finishIncomplete(int count) {
    return '$count Pflichtpunkte fehlen. Der Rundgang wird als unvollständig erfasst. Fortfahren?';
  }

  @override
  String get cancel => 'Abbrechen';

  @override
  String get confirm => 'Bestätigen';

  @override
  String get yes => 'Ja';

  @override
  String get no => 'Nein';

  @override
  String get required => 'Pflichtfeld';

  @override
  String outOfRange(String min, String max) {
    return 'Außerhalb des Bereichs $min – $max';
  }

  @override
  String get signHere => 'Unten mit dem Finger unterschreiben';

  @override
  String get clear => 'Löschen';

  @override
  String get scanCode => 'Code scannen';

  @override
  String get settings => 'Einstellungen';

  @override
  String get language => 'Sprache';

  @override
  String get theme => 'Design';

  @override
  String get themeSystem => 'System';

  @override
  String get themeLight => 'Hell';

  @override
  String get themeDark => 'Dunkel';

  @override
  String get rejectedTitle => 'Vom Server abgelehnt';

  @override
  String walkStatus(String status) {
    return 'Status: $status';
  }

  @override
  String get organization => 'Unternehmen';

  @override
  String get scope => 'Prüfumfang';

  @override
  String get reason_skip_reason_required =>
      'Grund für das Überspringen angeben.';

  @override
  String get reason_qr_mismatch => 'Der gescannte Code passt nicht zum Punkt.';

  @override
  String get reason_qr_revoked =>
      'Der QR-Code wurde gesperrt – melden Sie es dem Vorgesetzten.';

  @override
  String get reason_scan_required => 'Ein Kamerascan ist erforderlich.';

  @override
  String get reason_timestamps_required => 'Scanzeit fehlt.';

  @override
  String get reason_invalid_timestamps => 'Ungültige Prüfzeit.';

  @override
  String get reason_na_reason_required => 'Begründung für „entfällt” angeben.';

  @override
  String get reason_comment_required =>
      'Bei NOK ist ein Kommentar erforderlich.';

  @override
  String get reason_photo_required => 'Ein Foto ist erforderlich.';

  @override
  String get reason_required_answers_missing =>
      'Alle Pflichtfragen beantworten.';

  @override
  String get reason_ok_with_failed_answers =>
      'Einige Antworten sind nicht in Ordnung – Ergebnis kann nicht OK sein.';

  @override
  String get reason_point_already_recorded =>
      'Dieser Punkt wurde bereits von einem anderen Gerät erfasst.';

  @override
  String reason_other(String code) {
    return 'Fehler: $code';
  }
}
