/// Plain data models built from the server's `my_walk_bundle` JSON. Immutable, no Flutter imports.
library;

import 'package:uuid/uuid.dart';

String newUuid() => const Uuid().v4();

enum PointStatus { ok, nok, na, needsRepair, critical, skipped }

extension PointStatusX on PointStatus {
  String get wire => switch (this) {
        PointStatus.ok => 'ok',
        PointStatus.nok => 'nok',
        PointStatus.na => 'na',
        PointStatus.needsRepair => 'needs_repair',
        PointStatus.critical => 'critical',
        PointStatus.skipped => 'skipped',
      };
  bool get isProblem => this == PointStatus.nok || this == PointStatus.needsRepair || this == PointStatus.critical;
  static PointStatus parse(String s) => PointStatus.values.firstWhere((v) => v.wire == s, orElse: () => PointStatus.ok);
}

class ChecklistItem {
  ChecklistItem({
    required this.id,
    required this.question,
    required this.type,
    required this.required,
    required this.inRandomPool,
    required this.createdAt,
    this.helpText,
    this.unit,
    this.options = const [],
    this.minValue,
    this.maxValue,
    this.weight = 1,
    this.conditionItemId,
    this.conditionEquals,
    this.photoOnFail = false,
  });

  final String id;
  final String question;
  final String type;
  final bool required;
  final bool inRandomPool;
  final DateTime? createdAt;
  final String? helpText;
  final String? unit;
  final List<String> options;
  final num? minValue;
  final num? maxValue;
  final num weight;
  final String? conditionItemId;
  final Object? conditionEquals;
  final bool photoOnFail;

  factory ChecklistItem.fromJson(Map<String, dynamic> j) {
    final cond = j['condition'];
    return ChecklistItem(
      id: j['id'] as String,
      question: j['question'] as String? ?? '',
      type: j['item_type'] as String? ?? 'text',
      required: j['required'] as bool? ?? false,
      inRandomPool: j['in_random_pool'] as bool? ?? false,
      createdAt: j['created_at'] == null ? null : DateTime.tryParse(j['created_at'] as String),
      helpText: j['help_text'] as String?,
      unit: j['unit'] as String?,
      options: ((j['options'] as List?) ?? const []).map((e) => e.toString()).toList(),
      minValue: j['min_value'] as num?,
      maxValue: j['max_value'] as num?,
      weight: j['weight'] as num? ?? 1,
      conditionItemId: cond is Map ? cond['item_id'] as String? : null,
      conditionEquals: cond is Map ? cond['equals'] : null,
      photoOnFail: j['photo_on_fail'] as bool? ?? false,
    );
  }
}

class ControlPoint {
  ControlPoint({
    required this.id,
    required this.code,
    required this.name,
    required this.checklist,
    required this.qrTokens,
    this.location,
    this.department,
    this.description,
    this.inspectionScope = const [],
    this.requirePhoto = false,
    this.requirePhotoOnNok = false,
    this.requireCommentOnNok = false,
    this.expectedDurationSeconds,
    this.instructionId,
  });

  final String id;
  final String code;
  final String name;
  final List<ChecklistItem> checklist;
  final List<String> qrTokens;
  final String? location;
  final String? department;
  final String? description;
  final List<String> inspectionScope;
  final bool requirePhoto;
  final bool requirePhotoOnNok;
  final bool requireCommentOnNok;
  final int? expectedDurationSeconds;
  final String? instructionId;

  factory ControlPoint.fromJson(Map<String, dynamic> j) => ControlPoint(
        id: j['id'] as String,
        code: j['code'] as String? ?? '',
        name: j['name'] as String? ?? '',
        checklist: ((j['checklist'] as List?) ?? const []).map((e) => ChecklistItem.fromJson(Map<String, dynamic>.from(e as Map))).toList(),
        qrTokens: ((j['qr_tokens'] as List?) ?? const []).map((e) => e.toString()).toList(),
        location: j['location'] as String?,
        department: j['department'] as String?,
        description: j['description'] as String?,
        inspectionScope: ((j['inspection_scope'] as List?) ?? const []).map((e) => e.toString()).toList(),
        requirePhoto: j['require_photo'] as bool? ?? false,
        requirePhotoOnNok: j['require_photo_on_nok'] as bool? ?? false,
        requireCommentOnNok: j['require_comment_on_nok'] as bool? ?? false,
        expectedDurationSeconds: j['expected_duration_seconds'] as int?,
        instructionId: j['instruction_id'] as String?,
      );

  /// Items that apply in a given walk: base items plus random-pool items drawn for this walk.
  List<ChecklistItem> itemsFor(Walk walk) {
    final drawn = walk.randomItems[id] ?? const <String>[];
    return [
      ...checklist.where((i) => !i.inRandomPool),
      ...checklist.where((i) => i.inRandomPool && drawn.contains(i.id)),
    ];
  }
}

class WalkPoint {
  WalkPoint({required this.controlPointId, required this.position, required this.required});
  final String controlPointId;
  final int position;
  final bool required;
}

class Walk {
  Walk({
    required this.id,
    required this.title,
    required this.status,
    required this.points,
    required this.dueStart,
    required this.dueEnd,
    required this.enforceOrder,
    required this.randomItems,
    required this.doneOnServer,
    this.walkType,
    this.color,
    this.note,
  });

  final String id;
  final String title;
  final String status;
  final List<WalkPoint> points;
  final DateTime dueStart;
  final DateTime dueEnd;
  final bool enforceOrder;
  final Map<String, List<String>> randomItems;
  /// control_point_id -> status already accepted by the server (e.g. from another device).
  final Map<String, String> doneOnServer;
  final String? walkType;
  final String? color;
  final String? note;

  factory Walk.fromJson(Map<String, dynamic> j) {
    final pts = ((j['points'] as List?) ?? const [])
        .map((e) => Map<String, dynamic>.from(e as Map))
        .map((p) => WalkPoint(controlPointId: p['control_point_id'] as String, position: p['position'] as int? ?? 0, required: p['required'] as bool? ?? true))
        .toList()
      ..sort((a, b) => a.position.compareTo(b.position));
    final ri = <String, List<String>>{};
    final rawRi = j['random_items'];
    if (rawRi is Map) {
      rawRi.forEach((k, v) => ri[k.toString()] = (v as List).map((e) => e.toString()).toList());
    }
    final done = <String, String>{};
    for (final d in (j['done'] as List?) ?? const []) {
      final m = Map<String, dynamic>.from(d as Map);
      done[m['control_point_id'] as String] = m['status'] as String? ?? 'ok';
    }
    return Walk(
      id: j['id'] as String,
      title: j['title'] as String? ?? '',
      status: j['status'] as String? ?? 'planned',
      points: pts,
      dueStart: DateTime.parse(j['due_start'] as String),
      dueEnd: DateTime.parse(j['due_end'] as String),
      enforceOrder: j['enforce_order'] as bool? ?? false,
      randomItems: ri,
      doneOnServer: done,
      walkType: j['walk_type'] as String?,
      color: j['walk_type_color'] as String?,
      note: j['note'] as String?,
    );
  }
}

class Bundle {
  Bundle({required this.orgId, required this.serverTime, required this.walks, required this.controlPoints});
  final String orgId;
  final DateTime serverTime;
  final List<Walk> walks;
  final Map<String, ControlPoint> controlPoints;

  factory Bundle.fromJson(Map<String, dynamic> j) {
    final cps = ((j['control_points'] as List?) ?? const []).map((e) => ControlPoint.fromJson(Map<String, dynamic>.from(e as Map)));
    return Bundle(
      orgId: j['org_id'] as String,
      serverTime: DateTime.parse(j['server_time'] as String),
      walks: ((j['walks'] as List?) ?? const []).map((e) => Walk.fromJson(Map<String, dynamic>.from(e as Map))).toList(),
      controlPoints: {for (final c in cps) c.id: c},
    );
  }
}

/// One recorded check of a control point, created on the device and queued for upload.
class PointResult {
  PointResult({
    required this.clientUuid,
    required this.walkId,
    required this.controlPointId,
    required this.status,
    required this.answers,
    this.qrToken,
    this.scannedAt,
    this.startedAt,
    this.finishedAt,
    this.comment,
    this.naReason,
    this.skipReason,
    this.localPhotos = const [],
    this.photoPaths = const [],
  });

  final String clientUuid;
  final String walkId;
  final String controlPointId;
  final PointStatus status;
  final Map<String, Object?> answers;
  final String? qrToken;
  final DateTime? scannedAt;
  final DateTime? startedAt;
  final DateTime? finishedAt;
  final String? comment;
  final String? naReason;
  final String? skipReason;
  /// Files on the device (camera photos) not yet uploaded.
  final List<String> localPhotos;
  /// Storage object paths (`<org>/walks/<walk>/<file>`), filled after upload.
  final List<String> photoPaths;

  int get photoCount => localPhotos.length + photoPaths.length;

  Map<String, Object?> toServerJson() => {
        'client_uuid': clientUuid,
        'control_point_id': controlPointId,
        'status': status.wire,
        'qr_token': qrToken,
        'scan_method': status == PointStatus.skipped ? null : 'camera',
        'scanned_at': scannedAt?.toUtc().toIso8601String(),
        'started_at': startedAt?.toUtc().toIso8601String(),
        'finished_at': finishedAt?.toUtc().toIso8601String(),
        'comment': comment,
        'na_reason': naReason,
        'skip_reason': skipReason,
        'photo_paths': photoPaths,
        'answers': [for (final e in answers.entries) if (e.value != null) {'item_id': e.key, 'value': e.value}],
      };

  Map<String, Object?> toLocalJson() => {
        ...toServerJson(),
        'walk_id': walkId,
        'local_photos': localPhotos,
        'answers_map': answers,
      };

  factory PointResult.fromLocalJson(Map<String, dynamic> j) => PointResult(
        clientUuid: j['client_uuid'] as String,
        walkId: j['walk_id'] as String,
        controlPointId: j['control_point_id'] as String,
        status: PointStatusX.parse(j['status'] as String),
        answers: Map<String, Object?>.from((j['answers_map'] as Map?) ?? const {}),
        qrToken: j['qr_token'] as String?,
        scannedAt: _dt(j['scanned_at']),
        startedAt: _dt(j['started_at']),
        finishedAt: _dt(j['finished_at']),
        comment: j['comment'] as String?,
        naReason: j['na_reason'] as String?,
        skipReason: j['skip_reason'] as String?,
        localPhotos: ((j['local_photos'] as List?) ?? const []).cast<String>(),
        photoPaths: ((j['photo_paths'] as List?) ?? const []).cast<String>(),
      );

  PointResult copyWith({List<String>? localPhotos, List<String>? photoPaths}) => PointResult(
        clientUuid: clientUuid,
        walkId: walkId,
        controlPointId: controlPointId,
        status: status,
        answers: answers,
        qrToken: qrToken,
        scannedAt: scannedAt,
        startedAt: startedAt,
        finishedAt: finishedAt,
        comment: comment,
        naReason: naReason,
        skipReason: skipReason,
        localPhotos: localPhotos ?? this.localPhotos,
        photoPaths: photoPaths ?? this.photoPaths,
      );
}

DateTime? _dt(Object? v) => v == null ? null : DateTime.tryParse(v as String);
