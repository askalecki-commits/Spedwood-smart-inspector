/// Mirrors the server's app.answer_passed / app.evaluate_answers so the worker sees problems
/// before leaving the control point. The server re-validates everything on sync.
library;

import 'models.dart';

/// true = passed, false = failed, null = not gradable (text, photo, choices...).
bool? answerPassed(ChecklistItem item, Object? value) {
  if (value == null) return null;
  num? asNum() => value is num ? value : num.tryParse(value.toString().replaceAll(',', '.'));
  switch (item.type) {
    case 'yes_no':
      return value == true || value == 'yes';
    case 'ok_nok':
      return value == 'ok';
    case 'number':
    case 'temperature':
    case 'pressure':
    case 'dimension':
      final v = asNum();
      if (v == null) return false;
      return (item.minValue == null || v >= item.minValue!) && (item.maxValue == null || v <= item.maxValue!);
    case 'rating':
      final v = asNum();
      if (v == null) return false;
      return item.minValue == null || v >= item.minValue!;
    default:
      return null;
  }
}

bool isEmptyAnswer(Object? v) => v == null || (v is String && v.trim().isEmpty) || (v is List && v.isEmpty);

/// A conditional question is shown only when the referenced answer equals the expected value.
bool isVisible(ChecklistItem item, Map<String, Object?> answers) {
  if (item.conditionItemId == null) return true;
  return answers[item.conditionItemId] == item.conditionEquals;
}

class Evaluation {
  Evaluation({required this.score, required this.failed, required this.missingRequired, required this.failedItems});
  final double? score;
  final int failed;
  final List<String> missingRequired;
  final List<ChecklistItem> failedItems;
}

Evaluation evaluate(List<ChecklistItem> items, Map<String, Object?> answers) {
  num total = 0, got = 0;
  var failed = 0;
  final missing = <String>[];
  final failedItems = <ChecklistItem>[];
  for (final it in items) {
    if (!isVisible(it, answers)) continue;
    final v = answers[it.id];
    if (isEmptyAnswer(v)) {
      if (it.required) missing.add(it.id);
      continue;
    }
    final p = answerPassed(it, v);
    if (p == null) continue;
    total += it.weight;
    if (p) {
      got += it.weight;
    } else {
      failed++;
      failedItems.add(it);
    }
  }
  return Evaluation(
    score: total > 0 ? (got * 1000 / total).round() / 10 : null,
    failed: failed,
    missingRequired: missing,
    failedItems: failedItems,
  );
}
