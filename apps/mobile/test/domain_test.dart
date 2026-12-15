import 'dart:convert';
import 'dart:io';

import 'package:flutter_test/flutter_test.dart';
import 'package:spedwood_inspector/domain/answers.dart';
import 'package:spedwood_inspector/domain/models.dart';
import 'package:spedwood_inspector/domain/qr.dart';
import 'package:spedwood_inspector/domain/rules.dart';

ChecklistItem item(String id, String type, {bool required = true, num? min, num? max, String? condItem, Object? condEq, bool photoOnFail = false}) =>
    ChecklistItem(id: id, question: id, type: type, required: required, inRandomPool: false, createdAt: null,
        minValue: min, maxValue: max, conditionItemId: condItem, conditionEquals: condEq, photoOnFail: photoOnFail);

void main() {
  final bundle = Bundle.fromJson(jsonDecode(File('test/fixtures/bundle.json').readAsStringSync()) as Map<String, dynamic>);
  final walk = bundle.walks.first;
  final cp = bundle.controlPoints[walk.points.first.controlPointId]!;

  group('bundle parsing (real server payload)', () {
    test('walk, points and control points', () {
      expect(walk.points, isNotEmpty);
      expect(walk.points.map((p) => p.position).toList(), orderedEquals([...walk.points.map((p) => p.position)]..sort()));
      expect(cp.qrTokens, isNotEmpty);
      expect(cp.checklist, isNotEmpty);
    });
    test('random-pool items are only included when drawn for the walk', () {
      final pool = cp.checklist.where((i) => i.inRandomPool).map((i) => i.id).toSet();
      final drawn = walk.randomItems[cp.id] ?? const [];
      final applied = cp.itemsFor(walk).map((i) => i.id).toSet();
      for (final id in pool) {
        expect(applied.contains(id), drawn.contains(id));
      }
    });
  });

  group('QR payload', () {
    test('accepts app URL and raw token', () {
      expect(tokenFromPayload('https://inspector.example.com/q/AbCdEfGhIjKlMnOpQrSt12'), 'AbCdEfGhIjKlMnOpQrSt12');
      expect(tokenFromPayload('AbCdEfGhIjKlMnOpQrSt12'), 'AbCdEfGhIjKlMnOpQrSt12');
    });
    test('rejects foreign codes', () {
      expect(tokenFromPayload('https://example.com/product/123'), isNull);
      expect(tokenFromPayload('WIFI:S:net;P:secret;;'), isNull);
      expect(tokenFromPayload('short'), isNull);
    });
  });

  group('answer evaluation mirrors the server', () {
    test('types', () {
      expect(answerPassed(item('a', 'yes_no'), true), isTrue);
      expect(answerPassed(item('a', 'yes_no'), false), isFalse);
      expect(answerPassed(item('a', 'ok_nok'), 'nok'), isFalse);
      expect(answerPassed(item('a', 'temperature', min: 10, max: 60), 61), isFalse);
      expect(answerPassed(item('a', 'temperature', min: 10, max: 60), '25,5'), isTrue);
      expect(answerPassed(item('a', 'rating', min: 3, max: 5), 2), isFalse);
      expect(answerPassed(item('a', 'text'), 'x'), isNull);
    });
    test('conditional questions and required items', () {
      final items = [item('q1', 'yes_no'), item('q2', 'text', condItem: 'q1', condEq: false)];
      expect(evaluate(items, {'q1': true}).missingRequired, isEmpty);
      expect(evaluate(items, {'q1': false}).missingRequired, ['q2']);
    });
    test('score uses weights of gradable items', () {
      final items = [item('a', 'yes_no'), item('b', 'yes_no')];
      expect(evaluate(items, {'a': true, 'b': false}).score, 50);
    });
  });

  group('scan matching', () {
    test('known token of a walk point', () {
      expect(matchScan(cp.qrTokens.first, walk, bundle.controlPoints).check, ScanCheck.ok);
    });
    test('unknown token', () {
      expect(matchScan('ZZZZZZZZZZZZZZZZZZZZZZ', walk, bundle.controlPoints).check, ScanCheck.unknownCode);
    });
    test('enforced order returns next missing point', () {
      expect(nextRequiredPoint(walk, {}), walk.points.first.controlPointId);
      expect(nextRequiredPoint(walk, {walk.points.first.controlPointId}), walk.points[1].controlPointId);
    });
  });

  group('result validation (same reason codes as sync_walk)', () {
    final now = DateTime.now();
    PointResult res(PointStatus s, {Map<String, Object?> answers = const {}, String? comment, String? na, List<String> photos = const [], String? token}) =>
        PointResult(clientUuid: newUuid(), walkId: walk.id, controlPointId: cp.id, status: s, answers: answers, qrToken: token ?? cp.qrTokens.first,
            scannedAt: now, startedAt: now, finishedAt: now.add(const Duration(seconds: 30)), comment: comment, naReason: na, localPhotos: photos);
    Map<String, Object?> goodAnswers() => {
          for (final i in cp.itemsFor(walk))
            i.id: switch (i.type) { 'rating' => 5, 'yes_no' => true, 'photo' => 'p.jpg', _ => 'x' },
        };

    test('valid OK', () => expect(validateResult(res(PointStatus.ok, answers: goodAnswers(), photos: ['p.jpg']), cp, cp.itemsFor(walk)), isNull));
    test('missing answers', () => expect(validateResult(res(PointStatus.ok, photos: ['p.jpg']), cp, cp.itemsFor(walk)), 'required_answers_missing'));
    test('OK with failed answer', () {
      final a = goodAnswers();
      final rating = cp.itemsFor(walk).firstWhere((i) => i.type == 'rating');
      a[rating.id] = 1;
      expect(validateResult(res(PointStatus.ok, answers: a, photos: ['p.jpg']), cp, cp.itemsFor(walk)), 'ok_with_failed_answers');
    });
    test('N/A needs reason', () {
      expect(validateResult(res(PointStatus.na), cp, cp.itemsFor(walk)), 'na_reason_required');
      expect(validateResult(res(PointStatus.na, na: 'maszyna wyłączona'), cp, cp.itemsFor(walk)), isNull);
    });
    test('wrong QR', () => expect(validateResult(res(PointStatus.ok, token: 'other'), cp, cp.itemsFor(walk)), 'qr_mismatch'));
    test('NOK comment/photo rules', () {
      final strict = ControlPoint(id: cp.id, code: 'X', name: 'X', checklist: const [], qrTokens: cp.qrTokens, requireCommentOnNok: true, requirePhotoOnNok: true);
      expect(validateResult(res(PointStatus.nok), strict, const []), 'comment_required');
      expect(validateResult(res(PointStatus.nok, comment: 'pęknięta osłona'), strict, const []), 'photo_required');
      expect(validateResult(res(PointStatus.nok, comment: 'pęknięta osłona', photos: ['a.jpg']), strict, const []), isNull);
    });
    test('skip needs reason', () {
      final r = PointResult(clientUuid: newUuid(), walkId: walk.id, controlPointId: cp.id, status: PointStatus.skipped, answers: const {});
      expect(validateResult(r, cp, const []), 'skip_reason_required');
    });
  });
}
