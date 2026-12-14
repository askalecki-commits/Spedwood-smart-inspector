import 'dart:io';

import 'package:image_picker/image_picker.dart';
import 'package:material_ui/material_ui.dart';
import 'package:path/path.dart' as p;
import 'package:path_provider/path_provider.dart';

import '../domain/answers.dart';
import '../domain/models.dart';
import '../domain/qr.dart';
import '../domain/rules.dart';
import 'scan_screen.dart';
import 'scope.dart';
import 'signature_pad.dart';
import 'theme.dart';

/// Check of one control point after a successful camera scan.
class PointScreen extends StatefulWidget {
  const PointScreen({super.key, required this.walk, required this.point, required this.qrToken, required this.scannedAt});
  final Walk walk;
  final ControlPoint point;
  final String qrToken;
  final DateTime scannedAt;
  @override
  State<PointScreen> createState() => _PointScreenState();
}

class _PointScreenState extends State<PointScreen> {
  final _answers = <String, Object?>{};
  final _photos = <String>[];
  final _comment = TextEditingController();
  final _naReason = TextEditingController();
  late final DateTime _startedAt = DateTime.now();
  final _uuid = newUuid();
  PointStatus? _status;
  String? _error;
  String? _photoDir;

  List<ChecklistItem> get _items => widget.point.itemsFor(widget.walk);

  @override
  void initState() {
    super.initState();
    getApplicationSupportDirectory().then((d) async {
      final dir = Directory(p.join(d.path, 'photos'));
      await dir.create(recursive: true);
      if (mounted) setState(() => _photoDir = dir.path);
    });
  }

  /// Camera only (ImageSource.camera): photos cannot be attached from the gallery.
  Future<String?> _takePhoto() async {
    final x = await ImagePicker().pickImage(source: ImageSource.camera, maxWidth: 1920, imageQuality: 80);
    if (x == null || _photoDir == null) return null;
    final dest = p.join(_photoDir!, '$_uuid-${DateTime.now().millisecondsSinceEpoch}${p.extension(x.path).isEmpty ? '.jpg' : p.extension(x.path)}');
    await File(x.path).copy(dest);
    return dest;
  }

  Future<void> _save() async {
    final l = context.l;
    if (_status == null) return;
    final r = PointResult(
      clientUuid: _uuid,
      walkId: widget.walk.id,
      controlPointId: widget.point.id,
      status: _status!,
      answers: Map.of(_answers)..removeWhere((k, v) => isEmptyAnswer(v)),
      qrToken: widget.qrToken,
      scannedAt: widget.scannedAt,
      startedAt: _startedAt,
      finishedAt: DateTime.now(),
      comment: _comment.text.trim().isEmpty ? null : _comment.text.trim(),
      naReason: _naReason.text.trim().isEmpty ? null : _naReason.text.trim(),
      localPhotos: List.of(_photos),
    );
    final reason = validateResult(r, widget.point, _items);
    if (reason != null) {
      setState(() => _error = reasonText(l, reason));
      return;
    }
    await AppScope.read(context).saveResult(r);
    if (!mounted) return;
    ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(l.resultSaved)));
    Navigator.pop(context);
  }

  @override
  Widget build(BuildContext context) {
    final l = context.l;
    final cp = widget.point;
    final ev = evaluate(_items, _answers);
    return Scaffold(
      appBar: AppBar(title: Text('${cp.code} ${cp.name}')),
      body: ListView(padding: const EdgeInsets.all(16), children: [
        if (cp.location != null) Text(cp.location!, style: Theme.of(context).textTheme.titleMedium),
        if (cp.description != null) Padding(padding: const EdgeInsets.only(top: 8), child: Text(cp.description!)),
        if (cp.inspectionScope.isNotEmpty) ...[
          const SizedBox(height: 8),
          Text(l.scope, style: const TextStyle(fontWeight: FontWeight.w600)),
          for (final s in cp.inspectionScope) Text('• $s'),
        ],
        const Divider(height: 32),
        for (final item in _items.where((i) => isVisible(i, _answers)))
          Padding(
            padding: const EdgeInsets.only(bottom: 20),
            child: _AnswerField(
              item: item,
              value: _answers[item.id],
              failed: answerPassed(item, _answers[item.id]) == false,
              onChanged: (v) => setState(() => _answers[item.id] = v),
              takePhoto: _takePhoto,
              onPhoto: (path) => setState(() { _photos.add(path); _answers[item.id] = p.basename(path); }),
              photoDir: _photoDir,
            ),
          ),
        const Divider(height: 32),
        Wrap(spacing: 8, runSpacing: 8, children: [
          for (final (st, label, color) in [
            (PointStatus.ok, l.statusOk, okColor),
            (PointStatus.nok, l.statusNok, nokColor),
            (PointStatus.needsRepair, l.statusNeedsRepair, warnColor),
            (PointStatus.critical, l.statusCritical, criticalColor),
            (PointStatus.na, l.statusNa, Colors.blueGrey),
          ])
            ChoiceChip(
              label: Padding(padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 10), child: Text(label, style: const TextStyle(fontSize: 17, fontWeight: FontWeight.w600))),
              selected: _status == st,
              selectedColor: color.withValues(alpha: 0.35),
              side: BorderSide(color: color, width: 2),
              onSelected: (st == PointStatus.ok && ev.failed > 0) ? null : (_) => setState(() { _status = st; _error = null; }),
            ),
        ]),
        if (_status == PointStatus.na) Padding(padding: const EdgeInsets.only(top: 12), child: TextField(controller: _naReason, decoration: InputDecoration(labelText: l.naReason))),
        const SizedBox(height: 12),
        TextField(controller: _comment, maxLines: 3, decoration: InputDecoration(labelText: l.comment)),
        const SizedBox(height: 12),
        Row(children: [
          OutlinedButton.icon(
            icon: const Icon(Icons.photo_camera, size: 28),
            label: Text(l.takePhoto),
            onPressed: () async { final f = await _takePhoto(); if (f != null) setState(() => _photos.add(f)); },
          ),
          const SizedBox(width: 12),
          Text(l.photos(_photos.length)),
        ]),
        if (_photos.isNotEmpty)
          SizedBox(
            height: 88,
            child: ListView(scrollDirection: Axis.horizontal, children: [
              for (final f in _photos) Padding(padding: const EdgeInsets.all(4), child: Image.file(File(f), width: 80, height: 80, fit: BoxFit.cover)),
            ]),
          ),
        if (_error != null) Padding(padding: const EdgeInsets.only(top: 12), child: Text(_error!, style: const TextStyle(color: nokColor, fontSize: 16, fontWeight: FontWeight.w600))),
        const SizedBox(height: 16),
        FilledButton(onPressed: _status == null ? null : _save, child: Text(l.saveResult)),
        const SizedBox(height: 24),
      ]),
    );
  }
}

class _AnswerField extends StatelessWidget {
  const _AnswerField({required this.item, required this.value, required this.failed, required this.onChanged, required this.takePhoto, required this.onPhoto, required this.photoDir});
  final ChecklistItem item;
  final Object? value;
  final bool failed;
  final ValueChanged<Object?> onChanged;
  final Future<String?> Function() takePhoto;
  final ValueChanged<String> onPhoto;
  final String? photoDir;

  Widget _seg(List<(Object, String)> opts) => SegmentedButton<Object>(
        segments: [for (final (v, t) in opts) ButtonSegment(value: v, label: Padding(padding: const EdgeInsets.symmetric(vertical: 12), child: Text(t)))],
        selected: value == null ? {} : {value!},
        emptySelectionAllowed: true,
        onSelectionChanged: (s) => onChanged(s.isEmpty ? null : s.first),
      );

  @override
  Widget build(BuildContext context) {
    final l = context.l;
    final title = Row(children: [
      Expanded(child: Text(item.question, style: TextStyle(fontSize: 16, fontWeight: FontWeight.w600, color: failed ? nokColor : null))),
      if (item.required) Text(' *', style: TextStyle(color: Theme.of(context).colorScheme.error)),
    ]);
    final range = (item.minValue != null || item.maxValue != null) ? l.outOfRange('${item.minValue ?? '–'}', '${item.maxValue ?? '–'}') : null;
    final Widget field = switch (item.type) {
      'yes_no' => _seg([(true, l.yes), (false, l.no)]),
      'ok_nok' => _seg([('ok', l.statusOk), ('nok', l.statusNok)]),
      'single_choice' => Wrap(spacing: 8, children: [
          for (final o in item.options) ChoiceChip(label: Text(o), selected: value == o, onSelected: (s) => onChanged(s ? o : null)),
        ]),
      'multi_choice' => Wrap(spacing: 8, children: [
          for (final o in item.options)
            FilterChip(
              label: Text(o),
              selected: (value as List?)?.contains(o) ?? false,
              onSelected: (s) {
                final cur = [...((value as List?) ?? const [])];
                s ? cur.add(o) : cur.remove(o);
                onChanged(cur);
              },
            ),
        ]),
      'number' || 'temperature' || 'pressure' || 'dimension' => TextFormField(
          initialValue: value?.toString(),
          keyboardType: const TextInputType.numberWithOptions(decimal: true, signed: true),
          decoration: InputDecoration(suffixText: item.unit, helperText: failed ? range : null, helperStyle: const TextStyle(color: nokColor)),
          onChanged: (s) => onChanged(num.tryParse(s.replaceAll(',', '.'))),
        ),
      'rating' => _seg([for (var i = 1; i <= (item.maxValue ?? 5).toInt(); i++) (i, '$i')]),
      'photo' => OutlinedButton.icon(
          icon: Icon(value == null ? Icons.photo_camera : Icons.check, size: 28),
          label: Text(l.takePhoto),
          onPressed: () async { final f = await takePhoto(); if (f != null) onPhoto(f); },
        ),
      'signature' => photoDir == null
          ? const SizedBox.shrink()
          : Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
              Text(l.signHere),
              SignaturePad(directory: photoDir!, onSaved: (f) => f == null ? onChanged(null) : onPhoto(f)),
            ]),
      'qr_scan' => OutlinedButton.icon(
          icon: Icon(value == null ? Icons.qr_code_scanner : Icons.check, size: 28),
          label: Text(value == null ? l.scanCode : value.toString()),
          onPressed: () async {
            final r = await Navigator.push<ScanResult>(context, MaterialPageRoute(builder: (_) => ScanScreen(title: item.question)));
            if (r != null) onChanged(tokenFromPayload(r.raw) ?? r.raw);
          },
        ),
      _ => TextFormField(initialValue: value?.toString(), maxLines: 2, onChanged: onChanged),
    };
    return Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
      title,
      if (item.helpText != null) Text(item.helpText!, style: Theme.of(context).textTheme.bodySmall),
      const SizedBox(height: 8),
      field,
    ]);
  }
}
