/// Client-side validation of a point result. Same rules and reason codes as public.sync_walk,
/// so a result that passes here is accepted by the server (barring concurrent changes).
/// One extra client-side rule: items marked "photo on fail" require a photo when they fail.
library;

import 'answers.dart';
import 'models.dart';

enum ScanCheck { ok, unknownCode, otherPoint, notInWalk }

class ScanMatch {
  ScanMatch(this.check, [this.point]);
  final ScanCheck check;
  final ControlPoint? point;
}

/// Matches a scanned token to a control point of the walk using the offline bundle.
ScanMatch matchScan(String token, Walk walk, Map<String, ControlPoint> cps, {String? expectedPointId}) {
  final cp = cps.values.where((c) => c.qrTokens.contains(token)).firstOrNull;
  if (cp == null) return ScanMatch(ScanCheck.unknownCode);
  if (!walk.points.any((p) => p.controlPointId == cp.id)) return ScanMatch(ScanCheck.notInWalk, cp);
  if (expectedPointId != null && cp.id != expectedPointId) return ScanMatch(ScanCheck.otherPoint, cp);
  return ScanMatch(ScanCheck.ok, cp);
}

/// The next point that must be checked when the route enforces order.
String? nextRequiredPoint(Walk walk, Set<String> done) {
  for (final p in walk.points) {
    if (!done.contains(p.controlPointId)) return p.controlPointId;
  }
  return null;
}

/// Returns a reason code (same as server) or null if the result is valid.
String? validateResult(PointResult r, ControlPoint cp, List<ChecklistItem> items) {
  if (r.status == PointStatus.skipped) {
    return (r.skipReason ?? '').trim().isEmpty ? 'skip_reason_required' : null;
  }
  if (r.qrToken == null || !cp.qrTokens.contains(r.qrToken)) return 'qr_mismatch';
  if (r.scannedAt == null || r.finishedAt == null) return 'timestamps_required';
  if (r.finishedAt!.isBefore(r.scannedAt!)) return 'invalid_timestamps';
  if (r.status == PointStatus.na && (r.naReason ?? '').trim().isEmpty) return 'na_reason_required';
  if (r.status.isProblem) {
    if (cp.requireCommentOnNok && (r.comment ?? '').trim().isEmpty) return 'comment_required';
    if (cp.requirePhotoOnNok && r.photoCount == 0) return 'photo_required';
  }
  if (cp.requirePhoto && r.status != PointStatus.na && r.photoCount == 0) return 'photo_required';
  if (r.status != PointStatus.na) {
    final ev = evaluate(items, r.answers);
    if (ev.missingRequired.isNotEmpty) return 'required_answers_missing';
    if (r.status == PointStatus.ok && ev.failed > 0) return 'ok_with_failed_answers';
    if (ev.failedItems.any((i) => i.photoOnFail) && r.photoCount == 0) return 'photo_required';
  }
  return null;
}
