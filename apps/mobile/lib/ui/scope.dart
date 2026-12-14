import 'package:material_ui/material_ui.dart';

import '../app_state.dart';
import '../l10n/gen/app_localizations.dart';

class AppScope extends InheritedNotifier<AppState> {
  const AppScope({super.key, required super.notifier, required super.child});
  static AppState of(BuildContext context) => context.dependOnInheritedWidgetOfExactType<AppScope>()!.notifier!;
  static AppState read(BuildContext context) => context.getInheritedWidgetOfExactType<AppScope>()!.notifier!;
}

extension L10nX on BuildContext {
  AppLocalizations get l => AppLocalizations.of(this);
}

String reasonText(AppLocalizations l, String code) => switch (code) {
      'skip_reason_required' => l.reason_skip_reason_required,
      'qr_mismatch' => l.reason_qr_mismatch,
      'qr_revoked' => l.reason_qr_revoked,
      'scan_required' => l.reason_scan_required,
      'timestamps_required' => l.reason_timestamps_required,
      'invalid_timestamps' => l.reason_invalid_timestamps,
      'na_reason_required' => l.reason_na_reason_required,
      'comment_required' => l.reason_comment_required,
      'photo_required' => l.reason_photo_required,
      'required_answers_missing' => l.reason_required_answers_missing,
      'ok_with_failed_answers' => l.reason_ok_with_failed_answers,
      'point_already_recorded' => l.reason_point_already_recorded,
      _ => l.reason_other(code),
    };
