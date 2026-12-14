import 'dart:async';

import 'package:flutter/foundation.dart';
import 'package:flutter/widgets.dart';
import 'package:material_ui/material_ui.dart' show GlobalMaterialLocalizations;
import 'package:intl/intl.dart' as intl;

import 'app_localizations_de.dart';
import 'app_localizations_en.dart';
import 'app_localizations_pl.dart';
import 'app_localizations_uk.dart';

// ignore_for_file: type=lint

/// Callers can lookup localized strings with an instance of AppLocalizations
/// returned by `AppLocalizations.of(context)`.
///
/// Applications need to include `AppLocalizations.delegate()` in their app's
/// `localizationDelegates` list, and the locales they support in the app's
/// `supportedLocales` list. For example:
///
/// ```dart
/// import 'gen/app_localizations.dart';
///
/// return MaterialApp(
///   localizationsDelegates: AppLocalizations.localizationsDelegates,
///   supportedLocales: AppLocalizations.supportedLocales,
///   home: MyApplicationHome(),
/// );
/// ```
///
/// ## Update pubspec.yaml
///
/// Please make sure to update your pubspec.yaml to include the following
/// packages:
///
/// ```yaml
/// dependencies:
///   # Internationalization support.
///   flutter_localizations:
///     sdk: flutter
///   intl: any # Use the pinned version from flutter_localizations
///
///   # Rest of dependencies
/// ```
///
/// ## iOS Applications
///
/// iOS applications define key application metadata, including supported
/// locales, in an Info.plist file that is built into the application bundle.
/// To configure the locales supported by your app, you’ll need to edit this
/// file.
///
/// First, open your project’s ios/Runner.xcworkspace Xcode workspace file.
/// Then, in the Project Navigator, open the Info.plist file under the Runner
/// project’s Runner folder.
///
/// Next, select the Information Property List item, select Add Item from the
/// Editor menu, then select Localizations from the pop-up menu.
///
/// Select and expand the newly-created Localizations item then, for each
/// locale your application supports, add a new item and select the locale
/// you wish to add from the pop-up menu in the Value field. This list should
/// be consistent with the languages listed in the AppLocalizations.supportedLocales
/// property.
abstract class AppLocalizations {
  AppLocalizations(String locale)
    : localeName = intl.Intl.canonicalizedLocale(locale.toString());

  final String localeName;

  static AppLocalizations of(BuildContext context) {
    return Localizations.of<AppLocalizations>(context, AppLocalizations)!;
  }

  static const LocalizationsDelegate<AppLocalizations> delegate =
      _AppLocalizationsDelegate();

  /// A list of this localizations delegate along with the default localizations
  /// delegates.
  ///
  /// Returns a list of localizations delegates containing this delegate along with
  /// GlobalMaterialLocalizations.delegates.
  ///
  /// Additional delegates can be added by appending to this list in
  /// MaterialApp. This list does not have to be used at all if a custom list
  /// of delegates is preferred or required.
  static const List<LocalizationsDelegate<dynamic>> localizationsDelegates =
      <LocalizationsDelegate<dynamic>>[
        delegate,
        ...GlobalMaterialLocalizations.delegates,
      ];

  /// A list of this localizations delegate's supported locales.
  static const List<Locale> supportedLocales = <Locale>[
    Locale('de'),
    Locale('en'),
    Locale('pl'),
    Locale('uk'),
  ];

  /// No description provided for @appTitle.
  ///
  /// In pl, this message translates to:
  /// **'SPEDWOOD Inspektor'**
  String get appTitle;

  /// No description provided for @email.
  ///
  /// In pl, this message translates to:
  /// **'E-mail'**
  String get email;

  /// No description provided for @password.
  ///
  /// In pl, this message translates to:
  /// **'Hasło'**
  String get password;

  /// No description provided for @signIn.
  ///
  /// In pl, this message translates to:
  /// **'Zaloguj'**
  String get signIn;

  /// No description provided for @signOut.
  ///
  /// In pl, this message translates to:
  /// **'Wyloguj'**
  String get signOut;

  /// No description provided for @loginFailed.
  ///
  /// In pl, this message translates to:
  /// **'Nieprawidłowy e-mail lub hasło.'**
  String get loginFailed;

  /// No description provided for @noOrganization.
  ///
  /// In pl, this message translates to:
  /// **'Konto nie jest przypisane do żadnej firmy. Skontaktuj się z administratorem.'**
  String get noOrganization;

  /// No description provided for @myWalks.
  ///
  /// In pl, this message translates to:
  /// **'Moje obchody'**
  String get myWalks;

  /// No description provided for @noWalks.
  ///
  /// In pl, this message translates to:
  /// **'Brak zaplanowanych obchodów w najbliższych 24 h.'**
  String get noWalks;

  /// No description provided for @syncNow.
  ///
  /// In pl, this message translates to:
  /// **'Synchronizuj'**
  String get syncNow;

  /// No description provided for @lastSync.
  ///
  /// In pl, this message translates to:
  /// **'Ostatnia synchronizacja: {time}'**
  String lastSync(String time);

  /// No description provided for @never.
  ///
  /// In pl, this message translates to:
  /// **'nigdy'**
  String get never;

  /// No description provided for @pendingItems.
  ///
  /// In pl, this message translates to:
  /// **'Do wysłania: {count}'**
  String pendingItems(int count);

  /// No description provided for @offline.
  ///
  /// In pl, this message translates to:
  /// **'Tryb offline – dane zapisywane w telefonie'**
  String get offline;

  /// No description provided for @due.
  ///
  /// In pl, this message translates to:
  /// **'Termin: {from} – {to}'**
  String due(String from, String to);

  /// No description provided for @progress.
  ///
  /// In pl, this message translates to:
  /// **'{done} z {total} punktów'**
  String progress(int done, int total);

  /// No description provided for @scanPoint.
  ///
  /// In pl, this message translates to:
  /// **'Skanuj kod QR punktu'**
  String get scanPoint;

  /// No description provided for @scanHint.
  ///
  /// In pl, this message translates to:
  /// **'Skieruj aparat na kod QR punktu kontrolnego. Kodów nie można wczytać z galerii.'**
  String get scanHint;

  /// No description provided for @unknownCode.
  ///
  /// In pl, this message translates to:
  /// **'Nieznany kod – to nie jest kod punktu tej firmy.'**
  String get unknownCode;

  /// No description provided for @notInWalk.
  ///
  /// In pl, this message translates to:
  /// **'Punkt {code} nie należy do tego obchodu.'**
  String notInWalk(String code);

  /// No description provided for @wrongOrder.
  ///
  /// In pl, this message translates to:
  /// **'Ta trasa wymaga kolejności. Następny punkt: {code}.'**
  String wrongOrder(String code);

  /// No description provided for @alreadyDone.
  ///
  /// In pl, this message translates to:
  /// **'Punkt {code} został już skontrolowany w tym obchodzie.'**
  String alreadyDone(String code);

  /// No description provided for @cameraDenied.
  ///
  /// In pl, this message translates to:
  /// **'Brak dostępu do aparatu. Zezwól na użycie aparatu w ustawieniach telefonu.'**
  String get cameraDenied;

  /// No description provided for @statusOk.
  ///
  /// In pl, this message translates to:
  /// **'OK'**
  String get statusOk;

  /// No description provided for @statusNok.
  ///
  /// In pl, this message translates to:
  /// **'NOK'**
  String get statusNok;

  /// No description provided for @statusNa.
  ///
  /// In pl, this message translates to:
  /// **'Nie dotyczy'**
  String get statusNa;

  /// No description provided for @statusNeedsRepair.
  ///
  /// In pl, this message translates to:
  /// **'Wymaga naprawy'**
  String get statusNeedsRepair;

  /// No description provided for @statusCritical.
  ///
  /// In pl, this message translates to:
  /// **'Krytyczne zagrożenie'**
  String get statusCritical;

  /// No description provided for @skipPoint.
  ///
  /// In pl, this message translates to:
  /// **'Pomiń punkt'**
  String get skipPoint;

  /// No description provided for @skipReason.
  ///
  /// In pl, this message translates to:
  /// **'Powód pominięcia (np. brak dostępu)'**
  String get skipReason;

  /// No description provided for @naReason.
  ///
  /// In pl, this message translates to:
  /// **'Uzasadnienie „nie dotyczy”'**
  String get naReason;

  /// No description provided for @comment.
  ///
  /// In pl, this message translates to:
  /// **'Komentarz'**
  String get comment;

  /// No description provided for @takePhoto.
  ///
  /// In pl, this message translates to:
  /// **'Zrób zdjęcie'**
  String get takePhoto;

  /// No description provided for @photos.
  ///
  /// In pl, this message translates to:
  /// **'Zdjęcia: {count}'**
  String photos(int count);

  /// No description provided for @saveResult.
  ///
  /// In pl, this message translates to:
  /// **'Zapisz wynik'**
  String get saveResult;

  /// No description provided for @resultSaved.
  ///
  /// In pl, this message translates to:
  /// **'Zapisano w telefonie. Zostanie wysłane automatycznie.'**
  String get resultSaved;

  /// No description provided for @finishWalk.
  ///
  /// In pl, this message translates to:
  /// **'Zakończ obchód'**
  String get finishWalk;

  /// No description provided for @finishIncomplete.
  ///
  /// In pl, this message translates to:
  /// **'Brakuje {count} wymaganych punktów. Obchód zostanie zapisany jako niekompletny. Kontynuować?'**
  String finishIncomplete(int count);

  /// No description provided for @cancel.
  ///
  /// In pl, this message translates to:
  /// **'Anuluj'**
  String get cancel;

  /// No description provided for @confirm.
  ///
  /// In pl, this message translates to:
  /// **'Potwierdź'**
  String get confirm;

  /// No description provided for @yes.
  ///
  /// In pl, this message translates to:
  /// **'Tak'**
  String get yes;

  /// No description provided for @no.
  ///
  /// In pl, this message translates to:
  /// **'Nie'**
  String get no;

  /// No description provided for @required.
  ///
  /// In pl, this message translates to:
  /// **'Wymagane'**
  String get required;

  /// No description provided for @outOfRange.
  ///
  /// In pl, this message translates to:
  /// **'Poza zakresem {min} – {max}'**
  String outOfRange(String min, String max);

  /// No description provided for @signHere.
  ///
  /// In pl, this message translates to:
  /// **'Podpisz palcem w polu poniżej'**
  String get signHere;

  /// No description provided for @clear.
  ///
  /// In pl, this message translates to:
  /// **'Wyczyść'**
  String get clear;

  /// No description provided for @scanCode.
  ///
  /// In pl, this message translates to:
  /// **'Skanuj kod'**
  String get scanCode;

  /// No description provided for @settings.
  ///
  /// In pl, this message translates to:
  /// **'Ustawienia'**
  String get settings;

  /// No description provided for @language.
  ///
  /// In pl, this message translates to:
  /// **'Język'**
  String get language;

  /// No description provided for @theme.
  ///
  /// In pl, this message translates to:
  /// **'Motyw'**
  String get theme;

  /// No description provided for @themeSystem.
  ///
  /// In pl, this message translates to:
  /// **'Systemowy'**
  String get themeSystem;

  /// No description provided for @themeLight.
  ///
  /// In pl, this message translates to:
  /// **'Jasny'**
  String get themeLight;

  /// No description provided for @themeDark.
  ///
  /// In pl, this message translates to:
  /// **'Ciemny'**
  String get themeDark;

  /// No description provided for @rejectedTitle.
  ///
  /// In pl, this message translates to:
  /// **'Odrzucone przez serwer'**
  String get rejectedTitle;

  /// No description provided for @walkStatus.
  ///
  /// In pl, this message translates to:
  /// **'Status: {status}'**
  String walkStatus(String status);

  /// No description provided for @organization.
  ///
  /// In pl, this message translates to:
  /// **'Firma'**
  String get organization;

  /// No description provided for @scope.
  ///
  /// In pl, this message translates to:
  /// **'Zakres kontroli'**
  String get scope;

  /// No description provided for @reason_skip_reason_required.
  ///
  /// In pl, this message translates to:
  /// **'Podaj powód pominięcia punktu.'**
  String get reason_skip_reason_required;

  /// No description provided for @reason_qr_mismatch.
  ///
  /// In pl, this message translates to:
  /// **'Zeskanowany kod nie pasuje do punktu.'**
  String get reason_qr_mismatch;

  /// No description provided for @reason_qr_revoked.
  ///
  /// In pl, this message translates to:
  /// **'Kod QR został unieważniony – zgłoś to przełożonemu.'**
  String get reason_qr_revoked;

  /// No description provided for @reason_scan_required.
  ///
  /// In pl, this message translates to:
  /// **'Wymagane zeskanowanie kodu aparatem.'**
  String get reason_scan_required;

  /// No description provided for @reason_timestamps_required.
  ///
  /// In pl, this message translates to:
  /// **'Brak czasu skanowania.'**
  String get reason_timestamps_required;

  /// No description provided for @reason_invalid_timestamps.
  ///
  /// In pl, this message translates to:
  /// **'Nieprawidłowy czas kontroli.'**
  String get reason_invalid_timestamps;

  /// No description provided for @reason_na_reason_required.
  ///
  /// In pl, this message translates to:
  /// **'Podaj uzasadnienie „nie dotyczy”.'**
  String get reason_na_reason_required;

  /// No description provided for @reason_comment_required.
  ///
  /// In pl, this message translates to:
  /// **'Przy NOK wymagany jest komentarz.'**
  String get reason_comment_required;

  /// No description provided for @reason_photo_required.
  ///
  /// In pl, this message translates to:
  /// **'Wymagane jest zdjęcie.'**
  String get reason_photo_required;

  /// No description provided for @reason_required_answers_missing.
  ///
  /// In pl, this message translates to:
  /// **'Odpowiedz na wszystkie wymagane pytania.'**
  String get reason_required_answers_missing;

  /// No description provided for @reason_ok_with_failed_answers.
  ///
  /// In pl, this message translates to:
  /// **'Niektóre odpowiedzi są niezgodne – wynik nie może być OK.'**
  String get reason_ok_with_failed_answers;

  /// No description provided for @reason_point_already_recorded.
  ///
  /// In pl, this message translates to:
  /// **'Ten punkt został już zapisany z innego urządzenia.'**
  String get reason_point_already_recorded;

  /// No description provided for @reason_other.
  ///
  /// In pl, this message translates to:
  /// **'Błąd: {code}'**
  String reason_other(String code);
}

class _AppLocalizationsDelegate
    extends LocalizationsDelegate<AppLocalizations> {
  const _AppLocalizationsDelegate();

  @override
  Future<AppLocalizations> load(Locale locale) {
    return SynchronousFuture<AppLocalizations>(lookupAppLocalizations(locale));
  }

  @override
  bool isSupported(Locale locale) =>
      <String>['de', 'en', 'pl', 'uk'].contains(locale.languageCode);

  @override
  bool shouldReload(_AppLocalizationsDelegate old) => false;
}

AppLocalizations lookupAppLocalizations(Locale locale) {
  // Lookup logic when only language code is specified.
  switch (locale.languageCode) {
    case 'de':
      return AppLocalizationsDe();
    case 'en':
      return AppLocalizationsEn();
    case 'pl':
      return AppLocalizationsPl();
    case 'uk':
      return AppLocalizationsUk();
  }

  throw FlutterError(
    'AppLocalizations.delegate failed to load unsupported locale "$locale". This is likely '
    'an issue with the localizations generation tool. Please file an issue '
    'on GitHub with a reproducible sample app and the gen-l10n configuration '
    'that was used.',
  );
}
