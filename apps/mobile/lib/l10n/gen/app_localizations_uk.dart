// ignore: unused_import
import 'package:intl/intl.dart' as intl;

import 'app_localizations.dart';

// ignore_for_file: type=lint

/// The translations for Ukrainian (`uk`).
class AppLocalizationsUk extends AppLocalizations {
  AppLocalizationsUk([String locale = 'uk']) : super(locale);

  @override
  String get appTitle => 'SPEDWOOD Інспектор';

  @override
  String get email => 'E-mail';

  @override
  String get password => 'Пароль';

  @override
  String get signIn => 'Увійти';

  @override
  String get signOut => 'Вийти';

  @override
  String get loginFailed => 'Неправильний e-mail або пароль.';

  @override
  String get noOrganization =>
      'Обліковий запис не призначено жодній компанії. Зверніться до адміністратора.';

  @override
  String get myWalks => 'Мої обходи';

  @override
  String get noWalks => 'Немає запланованих обходів на найближчі 24 год.';

  @override
  String get syncNow => 'Синхронізувати';

  @override
  String lastSync(String time) {
    return 'Остання синхронізація: $time';
  }

  @override
  String get never => 'ніколи';

  @override
  String pendingItems(int count) {
    return 'Очікує відправлення: $count';
  }

  @override
  String get offline => 'Офлайн – дані зберігаються на пристрої';

  @override
  String due(String from, String to) {
    return 'Термін: $from – $to';
  }

  @override
  String progress(int done, int total) {
    return '$done з $total точок';
  }

  @override
  String get scanPoint => 'Скануйте QR-код точки';

  @override
  String get scanHint =>
      'Наведіть камеру на QR-код контрольної точки. Коди не можна завантажити з галереї.';

  @override
  String get unknownCode =>
      'Невідомий код – це не контрольна точка цієї компанії.';

  @override
  String notInWalk(String code) {
    return 'Точка $code не входить до цього обходу.';
  }

  @override
  String wrongOrder(String code) {
    return 'Цей маршрут вимагає порядку. Наступна точка: $code.';
  }

  @override
  String alreadyDone(String code) {
    return 'Точку $code вже перевірено в цьому обході.';
  }

  @override
  String get cameraDenied =>
      'Немає доступу до камери. Дозвольте камеру в налаштуваннях телефону.';

  @override
  String get statusOk => 'OK';

  @override
  String get statusNok => 'NOK';

  @override
  String get statusNa => 'Не стосується';

  @override
  String get statusNeedsRepair => 'Потребує ремонту';

  @override
  String get statusCritical => 'Критична небезпека';

  @override
  String get skipPoint => 'Пропустити точку';

  @override
  String get skipReason => 'Причина пропуску (напр. немає доступу)';

  @override
  String get naReason => 'Обґрунтування „не стосується”';

  @override
  String get comment => 'Коментар';

  @override
  String get takePhoto => 'Зробити фото';

  @override
  String photos(int count) {
    return 'Фото: $count';
  }

  @override
  String get saveResult => 'Зберегти результат';

  @override
  String get resultSaved =>
      'Збережено на пристрої. Буде відправлено автоматично.';

  @override
  String get finishWalk => 'Завершити обхід';

  @override
  String finishIncomplete(int count) {
    return 'Бракує $count обов\'язкових точок. Обхід буде записано як незавершений. Продовжити?';
  }

  @override
  String get cancel => 'Скасувати';

  @override
  String get confirm => 'Підтвердити';

  @override
  String get yes => 'Так';

  @override
  String get no => 'Ні';

  @override
  String get required => 'Обов\'язково';

  @override
  String outOfRange(String min, String max) {
    return 'Поза діапазоном $min – $max';
  }

  @override
  String get signHere => 'Підпишіться пальцем нижче';

  @override
  String get clear => 'Очистити';

  @override
  String get scanCode => 'Сканувати код';

  @override
  String get settings => 'Налаштування';

  @override
  String get language => 'Мова';

  @override
  String get theme => 'Тема';

  @override
  String get themeSystem => 'Системна';

  @override
  String get themeLight => 'Світла';

  @override
  String get themeDark => 'Темна';

  @override
  String get rejectedTitle => 'Відхилено сервером';

  @override
  String walkStatus(String status) {
    return 'Статус: $status';
  }

  @override
  String get organization => 'Компанія';

  @override
  String get scope => 'Обсяг перевірки';

  @override
  String get reason_skip_reason_required => 'Вкажіть причину пропуску.';

  @override
  String get reason_qr_mismatch => 'Відсканований код не відповідає точці.';

  @override
  String get reason_qr_revoked => 'QR-код анульовано – повідомте керівника.';

  @override
  String get reason_scan_required => 'Потрібне сканування камерою.';

  @override
  String get reason_timestamps_required => 'Відсутній час сканування.';

  @override
  String get reason_invalid_timestamps => 'Неправильний час перевірки.';

  @override
  String get reason_na_reason_required =>
      'Вкажіть обґрунтування „не стосується”.';

  @override
  String get reason_comment_required => 'Для NOK потрібен коментар.';

  @override
  String get reason_photo_required => 'Потрібне фото.';

  @override
  String get reason_required_answers_missing =>
      'Дайте відповідь на всі обов\'язкові питання.';

  @override
  String get reason_ok_with_failed_answers =>
      'Деякі відповіді невідповідні – результат не може бути OK.';

  @override
  String get reason_point_already_recorded =>
      'Цю точку вже записано з іншого пристрою.';

  @override
  String reason_other(String code) {
    return 'Помилка: $code';
  }
}
