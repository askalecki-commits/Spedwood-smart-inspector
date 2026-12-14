// ignore: unused_import
import 'package:intl/intl.dart' as intl;

import 'app_localizations.dart';

// ignore_for_file: type=lint

/// The translations for English (`en`).
class AppLocalizationsEn extends AppLocalizations {
  AppLocalizationsEn([String locale = 'en']) : super(locale);

  @override
  String get appTitle => 'SPEDWOOD Inspector';

  @override
  String get email => 'E-mail';

  @override
  String get password => 'Password';

  @override
  String get signIn => 'Sign in';

  @override
  String get signOut => 'Sign out';

  @override
  String get loginFailed => 'Invalid e-mail or password.';

  @override
  String get noOrganization =>
      'This account is not assigned to any company. Contact your administrator.';

  @override
  String get myWalks => 'My walks';

  @override
  String get noWalks => 'No walks planned in the next 24 h.';

  @override
  String get syncNow => 'Sync now';

  @override
  String lastSync(String time) {
    return 'Last sync: $time';
  }

  @override
  String get never => 'never';

  @override
  String pendingItems(int count) {
    return 'Waiting to upload: $count';
  }

  @override
  String get offline => 'Offline – data is saved on the device';

  @override
  String due(String from, String to) {
    return 'Due: $from – $to';
  }

  @override
  String progress(int done, int total) {
    return '$done of $total points';
  }

  @override
  String get scanPoint => 'Scan the point\'s QR code';

  @override
  String get scanHint =>
      'Point the camera at the control point\'s QR code. Codes cannot be loaded from the gallery.';

  @override
  String get unknownCode =>
      'Unknown code – not a control point of this company.';

  @override
  String notInWalk(String code) {
    return 'Point $code is not part of this walk.';
  }

  @override
  String wrongOrder(String code) {
    return 'This route enforces order. Next point: $code.';
  }

  @override
  String alreadyDone(String code) {
    return 'Point $code has already been checked in this walk.';
  }

  @override
  String get cameraDenied =>
      'No camera access. Allow camera use in the phone settings.';

  @override
  String get statusOk => 'OK';

  @override
  String get statusNok => 'NOK';

  @override
  String get statusNa => 'N/A';

  @override
  String get statusNeedsRepair => 'Needs repair';

  @override
  String get statusCritical => 'Critical hazard';

  @override
  String get skipPoint => 'Skip point';

  @override
  String get skipReason => 'Reason for skipping (e.g. no access)';

  @override
  String get naReason => 'Reason for N/A';

  @override
  String get comment => 'Comment';

  @override
  String get takePhoto => 'Take photo';

  @override
  String photos(int count) {
    return 'Photos: $count';
  }

  @override
  String get saveResult => 'Save result';

  @override
  String get resultSaved =>
      'Saved on the device. It will be uploaded automatically.';

  @override
  String get finishWalk => 'Finish walk';

  @override
  String finishIncomplete(int count) {
    return '$count required points are missing. The walk will be recorded as incomplete. Continue?';
  }

  @override
  String get cancel => 'Cancel';

  @override
  String get confirm => 'Confirm';

  @override
  String get yes => 'Yes';

  @override
  String get no => 'No';

  @override
  String get required => 'Required';

  @override
  String outOfRange(String min, String max) {
    return 'Out of range $min – $max';
  }

  @override
  String get signHere => 'Sign with your finger below';

  @override
  String get clear => 'Clear';

  @override
  String get scanCode => 'Scan code';

  @override
  String get settings => 'Settings';

  @override
  String get language => 'Language';

  @override
  String get theme => 'Theme';

  @override
  String get themeSystem => 'System';

  @override
  String get themeLight => 'Light';

  @override
  String get themeDark => 'Dark';

  @override
  String get rejectedTitle => 'Rejected by the server';

  @override
  String walkStatus(String status) {
    return 'Status: $status';
  }

  @override
  String get organization => 'Company';

  @override
  String get scope => 'Inspection scope';

  @override
  String get reason_skip_reason_required => 'Enter a reason for skipping.';

  @override
  String get reason_qr_mismatch => 'The scanned code does not match the point.';

  @override
  String get reason_qr_revoked =>
      'The QR code was revoked – report it to your supervisor.';

  @override
  String get reason_scan_required => 'A camera scan is required.';

  @override
  String get reason_timestamps_required => 'Scan time missing.';

  @override
  String get reason_invalid_timestamps => 'Invalid check time.';

  @override
  String get reason_na_reason_required => 'Enter a reason for N/A.';

  @override
  String get reason_comment_required => 'A comment is required for NOK.';

  @override
  String get reason_photo_required => 'A photo is required.';

  @override
  String get reason_required_answers_missing =>
      'Answer all required questions.';

  @override
  String get reason_ok_with_failed_answers =>
      'Some answers failed – the result cannot be OK.';

  @override
  String get reason_point_already_recorded =>
      'This point was already recorded from another device.';

  @override
  String reason_other(String code) {
    return 'Error: $code';
  }
}
