// ignore: unused_import
import 'package:intl/intl.dart' as intl;

import 'app_localizations.dart';

// ignore_for_file: type=lint

/// The translations for Polish (`pl`).
class AppLocalizationsPl extends AppLocalizations {
  AppLocalizationsPl([String locale = 'pl']) : super(locale);

  @override
  String get appTitle => 'SPEDWOOD Inspektor';

  @override
  String get email => 'E-mail';

  @override
  String get password => 'Hasło';

  @override
  String get signIn => 'Zaloguj';

  @override
  String get signOut => 'Wyloguj';

  @override
  String get loginFailed => 'Nieprawidłowy e-mail lub hasło.';

  @override
  String get noOrganization =>
      'Konto nie jest przypisane do żadnej firmy. Skontaktuj się z administratorem.';

  @override
  String get myWalks => 'Moje obchody';

  @override
  String get noWalks => 'Brak zaplanowanych obchodów w najbliższych 24 h.';

  @override
  String get syncNow => 'Synchronizuj';

  @override
  String lastSync(String time) {
    return 'Ostatnia synchronizacja: $time';
  }

  @override
  String get never => 'nigdy';

  @override
  String pendingItems(int count) {
    return 'Do wysłania: $count';
  }

  @override
  String get offline => 'Tryb offline – dane zapisywane w telefonie';

  @override
  String due(String from, String to) {
    return 'Termin: $from – $to';
  }

  @override
  String progress(int done, int total) {
    return '$done z $total punktów';
  }

  @override
  String get scanPoint => 'Skanuj kod QR punktu';

  @override
  String get scanHint =>
      'Skieruj aparat na kod QR punktu kontrolnego. Kodów nie można wczytać z galerii.';

  @override
  String get unknownCode => 'Nieznany kod – to nie jest kod punktu tej firmy.';

  @override
  String notInWalk(String code) {
    return 'Punkt $code nie należy do tego obchodu.';
  }

  @override
  String wrongOrder(String code) {
    return 'Ta trasa wymaga kolejności. Następny punkt: $code.';
  }

  @override
  String alreadyDone(String code) {
    return 'Punkt $code został już skontrolowany w tym obchodzie.';
  }

  @override
  String get cameraDenied =>
      'Brak dostępu do aparatu. Zezwól na użycie aparatu w ustawieniach telefonu.';

  @override
  String get statusOk => 'OK';

  @override
  String get statusNok => 'NOK';

  @override
  String get statusNa => 'Nie dotyczy';

  @override
  String get statusNeedsRepair => 'Wymaga naprawy';

  @override
  String get statusCritical => 'Krytyczne zagrożenie';

  @override
  String get skipPoint => 'Pomiń punkt';

  @override
  String get skipReason => 'Powód pominięcia (np. brak dostępu)';

  @override
  String get naReason => 'Uzasadnienie „nie dotyczy”';

  @override
  String get comment => 'Komentarz';

  @override
  String get takePhoto => 'Zrób zdjęcie';

  @override
  String photos(int count) {
    return 'Zdjęcia: $count';
  }

  @override
  String get saveResult => 'Zapisz wynik';

  @override
  String get resultSaved =>
      'Zapisano w telefonie. Zostanie wysłane automatycznie.';

  @override
  String get finishWalk => 'Zakończ obchód';

  @override
  String finishIncomplete(int count) {
    return 'Brakuje $count wymaganych punktów. Obchód zostanie zapisany jako niekompletny. Kontynuować?';
  }

  @override
  String get cancel => 'Anuluj';

  @override
  String get confirm => 'Potwierdź';

  @override
  String get yes => 'Tak';

  @override
  String get no => 'Nie';

  @override
  String get required => 'Wymagane';

  @override
  String outOfRange(String min, String max) {
    return 'Poza zakresem $min – $max';
  }

  @override
  String get signHere => 'Podpisz palcem w polu poniżej';

  @override
  String get clear => 'Wyczyść';

  @override
  String get scanCode => 'Skanuj kod';

  @override
  String get settings => 'Ustawienia';

  @override
  String get language => 'Język';

  @override
  String get theme => 'Motyw';

  @override
  String get themeSystem => 'Systemowy';

  @override
  String get themeLight => 'Jasny';

  @override
  String get themeDark => 'Ciemny';

  @override
  String get rejectedTitle => 'Odrzucone przez serwer';

  @override
  String walkStatus(String status) {
    return 'Status: $status';
  }

  @override
  String get organization => 'Firma';

  @override
  String get scope => 'Zakres kontroli';

  @override
  String get reason_skip_reason_required => 'Podaj powód pominięcia punktu.';

  @override
  String get reason_qr_mismatch => 'Zeskanowany kod nie pasuje do punktu.';

  @override
  String get reason_qr_revoked =>
      'Kod QR został unieważniony – zgłoś to przełożonemu.';

  @override
  String get reason_scan_required => 'Wymagane zeskanowanie kodu aparatem.';

  @override
  String get reason_timestamps_required => 'Brak czasu skanowania.';

  @override
  String get reason_invalid_timestamps => 'Nieprawidłowy czas kontroli.';

  @override
  String get reason_na_reason_required => 'Podaj uzasadnienie „nie dotyczy”.';

  @override
  String get reason_comment_required => 'Przy NOK wymagany jest komentarz.';

  @override
  String get reason_photo_required => 'Wymagane jest zdjęcie.';

  @override
  String get reason_required_answers_missing =>
      'Odpowiedz na wszystkie wymagane pytania.';

  @override
  String get reason_ok_with_failed_answers =>
      'Niektóre odpowiedzi są niezgodne – wynik nie może być OK.';

  @override
  String get reason_point_already_recorded =>
      'Ten punkt został już zapisany z innego urządzenia.';

  @override
  String reason_other(String code) {
    return 'Błąd: $code';
  }
}
