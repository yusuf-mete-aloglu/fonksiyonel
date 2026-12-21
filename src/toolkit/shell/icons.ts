import {
  Archive, ArchiveRestore, AudioLines, Barcode, Binary, Braces, CaseSensitive,
  CodeXml, CopyMinus, Crop, Eraser, FileCheck, FileImage, FileJson, FileMinus, FileSearch,
  FileText, Files, Film, FlipHorizontal, Frame, GalleryHorizontal, Hash, ImageDown, ImageUp,
  KeyRound, Link, ListOrdered, Maximize, Merge, Minimize, Palette, Pipette, QrCode, Regex,
  Replace, RotateCw, Ruler, ScanLine, Scissors, Shrink, Split, TextCursor,
  Video, WrapText, type LucideIcon,
} from 'lucide-react';

export const toolIcons: Record<string, LucideIcon> = {
  'image-convert': Replace, 'remove-bg': Eraser, 'image-compress': ImageDown,
  'image-resize': Maximize, 'image-crop': Crop, 'image-rotate': RotateCw,
  'image-flip': FlipHorizontal, 'image-metadata': FileSearch, 'image-strip': FileMinus,
  'image-svg': CodeXml, 'image-favicon': Frame, 'image-palette': Pipette, 'image-batch': Files,
  'pdf-merge': Merge, 'pdf-split': Split, 'pdf-compress': Shrink, 'pdf-rotate': RotateCw,
  'pdf-delete': FileMinus, 'pdf-reorder': ListOrdered, 'pdf-images': FileImage,
  'pdf-from-images': ImageUp, 'pdf-text': FileText, 'pdf-preview': FileSearch,
  'audio-convert': AudioLines, 'audio-trim': Scissors, 'video-convert': Video,
  'video-trim': Scissors, 'video-compress': Minimize, 'video-audio': AudioLines,
  'video-gif': Film, 'video-frame': GalleryHorizontal, 'word-counter': TextCursor,
  'text-diff': Split, 'text-case': CaseSensitive, 'unique-lines': CopyMinus,
  'sort-lines': ListOrdered, 'trim-text': WrapText, 'markdown-preview': FileText,
  'json-format': Braces, 'json-yaml': FileJson, base64: Binary,
  'url-encoding': Link, 'html-minify': CodeXml, 'css-minify': Minimize, 'js-minify': Shrink,
  'regex-test': Regex, hash: Hash, 'color-convert': Palette,
  'qr-create': QrCode,
  'qr-read': ScanLine, barcode: Barcode, password: KeyRound, 'zip-create': Archive,
  'zip-open': ArchiveRestore, 'unit-converter': Ruler, checksum: FileCheck,
};
