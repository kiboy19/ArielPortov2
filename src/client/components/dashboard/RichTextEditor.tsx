import { useEffect, useId, useRef, useState } from "react";
import Highlight from "@tiptap/extension-highlight";
import Image from "@tiptap/extension-image";
import Placeholder from "@tiptap/extension-placeholder";
import { Table, TableCell, TableHeader, TableRow } from "@tiptap/extension-table";
import TaskItem from "@tiptap/extension-task-item";
import TaskList from "@tiptap/extension-task-list";
import TextAlign from "@tiptap/extension-text-align";
import { Color, TextStyle } from "@tiptap/extension-text-style";
import { EditorContent, useEditor } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import { apiFetch } from "../../lib/api";
import { FaIcon } from "../../lib/icons";
import { toEditorHtml } from "../../lib/rich-text";
import { isSafeMediaUrl, isSafeUrl } from "../landing/bento-shared";
import { MarkdownView } from "../MarkdownView";

export interface RichTextEditorProps {
  id?: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  error?: string;
  errorId?: string;
  uploader?: (file: File) => Promise<string>;
}

const TEXT_COLORS = [
  { label: "Biru Cobalt", value: "#3b82f6" },
  { label: "Cyan", value: "#06b6d4" },
  { label: "Hijau Emerald", value: "#10b981" },
  { label: "Kuning Amber", value: "#f59e0b" },
  { label: "Merah Rose", value: "#f43f5e" },
  { label: "Ungu Violet", value: "#8b5cf6" },
];

const HIGHLIGHT_COLORS = [
  { label: "Stabilo Kuning", value: "#fef08a" },
  { label: "Stabilo Biru", value: "#bfdbfe" },
  { label: "Stabilo Hijau", value: "#bbf7d0" },
  { label: "Stabilo Merah Muda", value: "#fecdd3" },
];

async function defaultImageUploader(file: File): Promise<string> {
  const form = new FormData();
  form.append("file", file);
  const res = await apiFetch<{ url: string }>("/api/admin/upload", {
    method: "POST",
    body: form,
  });
  return res.url;
}

function normalizeEditorHtml(html: string): string {
  const cleaned = html.trim();
  if (!cleaned || cleaned === "<p></p>" || cleaned === "<p><br></p>") {
    return "";
  }
  return cleaned;
}

interface ToolbarButtonProps {
  title: string;
  active?: boolean;
  disabled?: boolean;
  onClick: () => void;
  children: React.ReactNode;
}

function ToolbarButton({ title, active, disabled, onClick, children }: ToolbarButtonProps) {
  return (
    <button
      type="button"
      title={title}
      aria-label={title}
      aria-pressed={active !== undefined ? active : undefined}
      disabled={disabled}
      onClick={onClick}
      className={`inline-flex h-8 min-w-[32px] items-center justify-center rounded-lg px-2 text-xs font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-40 ${
        active
          ? "bg-[var(--accent)] text-[var(--accent-ink)]"
          : "text-[var(--muted)] hover:bg-[var(--surface)] hover:text-[var(--text)]"
      }`}
    >
      {children}
    </button>
  );
}

function ToolbarDivider() {
  return <span aria-hidden="true" className="mx-0.5 h-5 w-px bg-[var(--border)]" />;
}

/** Rich WYSIWYG TipTap editor shared by Blog and Project CMS forms with live public preview parity. */
export function RichTextEditor({
  id,
  label,
  value,
  onChange,
  placeholder = "Tulis konten artikel atau studi kasus di sini...",
  error,
  errorId,
  uploader = defaultImageUploader,
}: RichTextEditorProps) {
  const autoId = useId();
  const labelId = `${id ?? autoId}-label`;
  const fileInputRef = useRef<HTMLInputElement>(null);
  const lastEmittedRef = useRef<string>(value);

  const [mode, setMode] = useState<"editor" | "preview">("editor");
  const [activePopover, setActivePopover] = useState<"none" | "link" | "image" | "color">("none");
  const [linkUrl, setLinkUrl] = useState("");
  const [imageUrl, setImageUrl] = useState("");
  const [imageAlt, setImageAlt] = useState("");
  const [uploadingImage, setUploadingImage] = useState(false);
  const [subError, setSubError] = useState<string | null>(null);

  const editor = useEditor({
    extensions: [
      StarterKit.configure({
        heading: { levels: [1, 2, 3] },
        link: {
          openOnClick: false,
          autolink: true,
          protocols: ["http", "https", "mailto"],
        },
      }),
      TextStyle,
      Color,
      Highlight.configure({ multicolor: true }),
      TextAlign.configure({ types: ["heading", "paragraph"] }),
      TaskList,
      TaskItem.configure({ nested: true }),
      Table.configure({ resizable: false }),
      TableRow,
      TableHeader,
      TableCell,
      Image.configure({ inline: false, allowBase64: false }),
      Placeholder.configure({ placeholder }),
    ],
    content: toEditorHtml(value),
    editorProps: {
      attributes: {
        role: "textbox",
        "aria-multiline": "true",
        "aria-labelledby": labelId,
        ...(error ? { "aria-invalid": "true" } : {}),
        ...(error && errorId ? { "aria-describedby": errorId } : {}),
      },
    },
    onUpdate: ({ editor: current }) => {
      const next = normalizeEditorHtml(current.getHTML());
      lastEmittedRef.current = next;
      onChange(next);
    },
  });

  // Sync external form changes (switching edited item or resetting form) into TipTap without clobbering active typing
  useEffect(() => {
    if (!editor) return;
    if (value === lastEmittedRef.current) return;
    const nextHtml = toEditorHtml(value);
    const currentHtml = normalizeEditorHtml(editor.getHTML());
    if (nextHtml !== currentHtml) {
      editor.commands.setContent(nextHtml, { emitUpdate: false });
    }
    lastEmittedRef.current = value;
  }, [editor, value]);

  const openLinkPopover = () => {
    setSubError(null);
    if (activePopover === "link") {
      setActivePopover("none");
      return;
    }
    const existingHref = (editor?.getAttributes("link")?.href as string | undefined) ?? "";
    setLinkUrl(existingHref);
    setActivePopover("link");
  };

  const applyLink = () => {
    if (!editor) return;
    const trimmed = linkUrl.trim();
    if (!trimmed) {
      editor.chain().focus().extendMarkRange("link").unsetLink().run();
      setActivePopover("none");
      setSubError(null);
      return;
    }
    if (!isSafeUrl(trimmed)) {
      setSubError("URL tautan harus diawali http://, https://, mailto:, atau /.");
      return;
    }
    editor.chain().focus().extendMarkRange("link").setLink({ href: trimmed }).run();
    setActivePopover("none");
    setSubError(null);
  };

  const insertImageByUrl = () => {
    if (!editor) return;
    const trimmed = imageUrl.trim();
    if (!isSafeMediaUrl(trimmed)) {
      setSubError("URL gambar harus berupa path /uploads/... atau http(s):// yang valid.");
      return;
    }
    editor.chain().focus().setImage({ src: trimmed, alt: imageAlt.trim() || "Gambar konten" }).run();
    setImageUrl("");
    setImageAlt("");
    setSubError(null);
    setActivePopover("none");
  };

  const handleUploadInlineImage = async (file: File) => {
    if (!editor) return;
    setUploadingImage(true);
    setSubError(null);
    try {
      const uploadedUrl = await uploader(file);
      editor
        .chain()
        .focus()
        .setImage({ src: uploadedUrl, alt: imageAlt.trim() || file.name.replace(/\.[^.]+$/, "") })
        .run();
      setImageAlt("");
      setActivePopover("none");
    } catch (err) {
      setSubError(err instanceof Error ? err.message : "Gagal mengunggah gambar.");
    } finally {
      setUploadingImage(false);
    }
  };

  const inTable = editor?.isActive("table") ?? false;

  return (
    <div className="space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span id={labelId} className="text-sm font-medium text-[var(--text)]">
          {label}
        </span>
        <div
          role="group"
          aria-label="Mode tampilan editor konten"
          className="inline-flex rounded-xl border border-[var(--border)] bg-[var(--surface-2)] p-1"
        >
          <button
            type="button"
            aria-pressed={mode === "editor"}
            onClick={() => setMode("editor")}
            className={`min-h-[34px] rounded-lg px-3 text-xs font-semibold transition-colors ${
              mode === "editor"
                ? "bg-[var(--accent)] text-[var(--accent-ink)]"
                : "text-[var(--muted)] hover:text-[var(--text)]"
            }`}
          >
            <FaIcon icon="fa-solid fa-pen-to-square" className="mr-1.5" />
            Editor
          </button>
          <button
            type="button"
            aria-pressed={mode === "preview"}
            onClick={() => setMode("preview")}
            className={`min-h-[34px] rounded-lg px-3 text-xs font-semibold transition-colors ${
              mode === "preview"
                ? "bg-[var(--accent)] text-[var(--accent-ink)]"
                : "text-[var(--muted)] hover:text-[var(--text)]"
            }`}
          >
            <FaIcon icon="fa-solid fa-eye" className="mr-1.5" />
            Pratinjau Publik
          </button>
        </div>
      </div>

      {mode === "preview" ? (
        <div className="min-h-[260px] rounded-2xl border border-[var(--border)] bg-[var(--bg)] p-5">
          {value.trim() ? (
            <MarkdownView content={value} />
          ) : (
            <p className="text-sm text-[var(--muted)]">Belum ada konten untuk dipratinjau.</p>
          )}
        </div>
      ) : (
        <div
          className={`overflow-hidden rounded-2xl border bg-[var(--bg)] transition-colors focus-within:border-[var(--accent)] ${
            error ? "border-rose-500/70" : "border-[var(--border)]"
          }`}
        >
          {/* Rich Formatting Toolbar */}
          <div
            role="toolbar"
            aria-label={`Toolbar gaya ${label}`}
            className="flex flex-wrap items-center gap-1 border-b border-[var(--border)] bg-[var(--surface-2)] px-2.5 py-2"
          >
            <ToolbarButton
              title="Undo"
              disabled={!editor?.can().undo()}
              onClick={() => editor?.chain().focus().undo().run()}
            >
              <FaIcon icon="fa-solid fa-rotate-left" />
            </ToolbarButton>
            <ToolbarButton
              title="Redo"
              disabled={!editor?.can().redo()}
              onClick={() => editor?.chain().focus().redo().run()}
            >
              <FaIcon icon="fa-solid fa-rotate-right" />
            </ToolbarButton>

            <ToolbarDivider />

            <ToolbarButton
              title="Paragraf"
              active={editor?.isActive("paragraph")}
              onClick={() => editor?.chain().focus().setParagraph().run()}
            >
              <FaIcon icon="fa-solid fa-paragraph" />
            </ToolbarButton>
            <ToolbarButton
              title="Heading 1"
              active={editor?.isActive("heading", { level: 1 })}
              onClick={() => editor?.chain().focus().toggleHeading({ level: 1 }).run()}
            >
              H1
            </ToolbarButton>
            <ToolbarButton
              title="Heading 2"
              active={editor?.isActive("heading", { level: 2 })}
              onClick={() => editor?.chain().focus().toggleHeading({ level: 2 }).run()}
            >
              H2
            </ToolbarButton>
            <ToolbarButton
              title="Heading 3"
              active={editor?.isActive("heading", { level: 3 })}
              onClick={() => editor?.chain().focus().toggleHeading({ level: 3 }).run()}
            >
              H3
            </ToolbarButton>

            <ToolbarDivider />

            <ToolbarButton
              title="Tebal (Bold)"
              active={editor?.isActive("bold")}
              onClick={() => editor?.chain().focus().toggleBold().run()}
            >
              <FaIcon icon="fa-solid fa-bold" />
            </ToolbarButton>
            <ToolbarButton
              title="Miring (Italic)"
              active={editor?.isActive("italic")}
              onClick={() => editor?.chain().focus().toggleItalic().run()}
            >
              <FaIcon icon="fa-solid fa-italic" />
            </ToolbarButton>
            <ToolbarButton
              title="Garis Bawah (Underline)"
              active={editor?.isActive("underline")}
              onClick={() => editor?.chain().focus().toggleUnderline().run()}
            >
              <FaIcon icon="fa-solid fa-underline" />
            </ToolbarButton>
            <ToolbarButton
              title="Coret (Strikethrough)"
              active={editor?.isActive("strike")}
              onClick={() => editor?.chain().focus().toggleStrike().run()}
            >
              <FaIcon icon="fa-solid fa-strikethrough" />
            </ToolbarButton>
            <ToolbarButton
              title="Kode Sebaris (Inline Code)"
              active={editor?.isActive("code")}
              onClick={() => editor?.chain().focus().toggleCode().run()}
            >
              <FaIcon icon="fa-solid fa-code" />
            </ToolbarButton>
            <ToolbarButton
              title="Warna Teks & Stabilo"
              active={activePopover === "color" || editor?.isActive("highlight")}
              onClick={() => {
                setSubError(null);
                setActivePopover((prev) => (prev === "color" ? "none" : "color"));
              }}
            >
              <FaIcon icon="fa-solid fa-palette" />
            </ToolbarButton>
            <ToolbarButton
              title="Stabilo (Highlight)"
              active={editor?.isActive("highlight")}
              onClick={() => editor?.chain().focus().toggleHighlight().run()}
            >
              <FaIcon icon="fa-solid fa-highlighter" />
            </ToolbarButton>

            <ToolbarDivider />

            <ToolbarButton
              title="Rata Kiri"
              active={editor?.isActive({ textAlign: "left" })}
              onClick={() => editor?.chain().focus().setTextAlign("left").run()}
            >
              <FaIcon icon="fa-solid fa-align-left" />
            </ToolbarButton>
            <ToolbarButton
              title="Rata Tengah"
              active={editor?.isActive({ textAlign: "center" })}
              onClick={() => editor?.chain().focus().setTextAlign("center").run()}
            >
              <FaIcon icon="fa-solid fa-align-center" />
            </ToolbarButton>
            <ToolbarButton
              title="Rata Kanan"
              active={editor?.isActive({ textAlign: "right" })}
              onClick={() => editor?.chain().focus().setTextAlign("right").run()}
            >
              <FaIcon icon="fa-solid fa-align-right" />
            </ToolbarButton>
            <ToolbarButton
              title="Rata Kiri-Kanan (Justify)"
              active={editor?.isActive({ textAlign: "justify" })}
              onClick={() => editor?.chain().focus().setTextAlign("justify").run()}
            >
              <FaIcon icon="fa-solid fa-align-justify" />
            </ToolbarButton>

            <ToolbarDivider />

            <ToolbarButton
              title="Daftar Poin (Bullet List)"
              active={editor?.isActive("bulletList")}
              onClick={() => editor?.chain().focus().toggleBulletList().run()}
            >
              <FaIcon icon="fa-solid fa-list-ul" />
            </ToolbarButton>
            <ToolbarButton
              title="Daftar Bernomor (Ordered List)"
              active={editor?.isActive("orderedList")}
              onClick={() => editor?.chain().focus().toggleOrderedList().run()}
            >
              <FaIcon icon="fa-solid fa-list-ol" />
            </ToolbarButton>
            <ToolbarButton
              title="Checklist (Task List)"
              active={editor?.isActive("taskList")}
              onClick={() => editor?.chain().focus().toggleTaskList().run()}
            >
              <FaIcon icon="fa-solid fa-list-check" />
            </ToolbarButton>
            <ToolbarButton
              title="Kutipan (Blockquote)"
              active={editor?.isActive("blockquote")}
              onClick={() => editor?.chain().focus().toggleBlockquote().run()}
            >
              <FaIcon icon="fa-solid fa-quote-left" />
            </ToolbarButton>
            <ToolbarButton
              title="Blok Kode (Code Block)"
              active={editor?.isActive("codeBlock")}
              onClick={() => editor?.chain().focus().toggleCodeBlock().run()}
            >
              <FaIcon icon="fa-solid fa-file-code" />
            </ToolbarButton>
            <ToolbarButton
              title="Garis Pemisah"
              onClick={() => editor?.chain().focus().setHorizontalRule().run()}
            >
              <FaIcon icon="fa-solid fa-minus" />
            </ToolbarButton>

            <ToolbarDivider />

            <ToolbarButton
              title="Sisipkan / Edit Tautan"
              active={activePopover === "link" || editor?.isActive("link")}
              onClick={openLinkPopover}
            >
              <FaIcon icon="fa-solid fa-link" />
            </ToolbarButton>
            {editor?.isActive("link") ? (
              <ToolbarButton
                title="Hapus Tautan"
                onClick={() => editor.chain().focus().unsetLink().run()}
              >
                <FaIcon icon="fa-solid fa-link-slash" />
              </ToolbarButton>
            ) : null}
            <ToolbarButton
              title="Sisipkan Gambar"
              active={activePopover === "image"}
              onClick={() => {
                setSubError(null);
                setActivePopover((prev) => (prev === "image" ? "none" : "image"));
              }}
            >
              <FaIcon icon="fa-solid fa-image" />
            </ToolbarButton>
            <ToolbarButton
              title="Sisipkan Tabel (3×3)"
              active={inTable}
              onClick={() =>
                editor?.chain().focus().insertTable({ rows: 3, cols: 3, withHeaderRow: true }).run()
              }
            >
              <FaIcon icon="fa-solid fa-table" />
            </ToolbarButton>
            <ToolbarButton
              title="Bersihkan Format"
              onClick={() => editor?.chain().focus().unsetAllMarks().clearNodes().run()}
            >
              <FaIcon icon="fa-solid fa-eraser" />
            </ToolbarButton>
          </div>

          {/* Contextual Table Controls */}
          {inTable ? (
            <div className="flex flex-wrap items-center gap-1.5 border-b border-[var(--border)] bg-[var(--surface)] px-3 py-1.5 text-xs">
              <span className="font-semibold text-[var(--accent-text)]">Tabel:</span>
              <button
                type="button"
                onClick={() => editor?.chain().focus().addRowAfter().run()}
                className="rounded-md border border-[var(--border)] bg-[var(--surface-2)] px-2 py-1 text-[var(--text)] hover:border-[var(--accent)]"
              >
                + Baris
              </button>
              <button
                type="button"
                onClick={() => editor?.chain().focus().addColumnAfter().run()}
                className="rounded-md border border-[var(--border)] bg-[var(--surface-2)] px-2 py-1 text-[var(--text)] hover:border-[var(--accent)]"
              >
                + Kolom
              </button>
              <button
                type="button"
                onClick={() => editor?.chain().focus().deleteRow().run()}
                className="rounded-md border border-[var(--border)] bg-[var(--surface-2)] px-2 py-1 text-[var(--muted)] hover:border-rose-400 hover:text-rose-400"
              >
                Hapus Baris
              </button>
              <button
                type="button"
                onClick={() => editor?.chain().focus().deleteColumn().run()}
                className="rounded-md border border-[var(--border)] bg-[var(--surface-2)] px-2 py-1 text-[var(--muted)] hover:border-rose-400 hover:text-rose-400"
              >
                Hapus Kolom
              </button>
              <button
                type="button"
                onClick={() => editor?.chain().focus().deleteTable().run()}
                className="rounded-md border border-rose-500/40 bg-rose-500/10 px-2 py-1 text-rose-400 hover:bg-rose-500/20"
              >
                Hapus Tabel
              </button>
            </div>
          ) : null}

          {/* Color & Highlight Sub-bar */}
          {activePopover === "color" ? (
            <div className="flex flex-wrap items-center gap-4 border-b border-[var(--border)] bg-[var(--surface)] px-3 py-2.5 text-xs">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="font-semibold text-[var(--muted)]">Warna Teks:</span>
                {TEXT_COLORS.map((c) => (
                  <button
                    key={c.value}
                    type="button"
                    title={c.label}
                    aria-label={`Warna teks ${c.label}`}
                    onClick={() => editor?.chain().focus().setColor(c.value).run()}
                    style={{ backgroundColor: c.value }}
                    className="h-6 w-6 rounded-full border border-[var(--border)] transition-transform hover:scale-110"
                  />
                ))}
                <input
                  type="color"
                  aria-label="Pilih warna teks kustom"
                  onChange={(e) => editor?.chain().focus().setColor(e.target.value).run()}
                  className="h-6 w-7 cursor-pointer rounded border border-[var(--border)] bg-transparent p-0"
                />
                <button
                  type="button"
                  onClick={() => editor?.chain().focus().unsetColor().run()}
                  className="rounded-md border border-[var(--border)] px-2 py-1 text-[var(--muted)] hover:text-[var(--text)]"
                >
                  Reset
                </button>
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="font-semibold text-[var(--muted)]">Stabilo:</span>
                {HIGHLIGHT_COLORS.map((c) => (
                  <button
                    key={c.value}
                    type="button"
                    title={c.label}
                    aria-label={c.label}
                    onClick={() => editor?.chain().focus().setHighlight({ color: c.value }).run()}
                    style={{ backgroundColor: c.value }}
                    className="h-6 w-6 rounded-md border border-[var(--border)] transition-transform hover:scale-110"
                  />
                ))}
                <button
                  type="button"
                  onClick={() => editor?.chain().focus().unsetHighlight().run()}
                  className="rounded-md border border-[var(--border)] px-2 py-1 text-[var(--muted)] hover:text-[var(--text)]"
                >
                  Hapus Stabilo
                </button>
              </div>
            </div>
          ) : null}

          {/* Link Sub-bar */}
          {activePopover === "link" ? (
            <div className="flex flex-wrap items-center gap-2 border-b border-[var(--border)] bg-[var(--surface)] px-3 py-2.5 text-xs">
              <input
                type="url"
                value={linkUrl}
                onChange={(e) => {
                  setLinkUrl(e.target.value);
                  setSubError(null);
                }}
                placeholder="https://contoh.com atau /projects"
                aria-label="URL tautan"
                className="min-h-[36px] flex-1 rounded-lg border border-[var(--border)] bg-[var(--bg)] px-3 text-xs text-[var(--text)]"
              />
              <button
                type="button"
                onClick={applyLink}
                className="tactile-btn tactile-btn-accent min-h-[36px] px-3 py-1.5 text-xs"
              >
                Terapkan Link
              </button>
              <button
                type="button"
                onClick={() => setActivePopover("none")}
                className="tactile-btn min-h-[36px] px-3 py-1.5 text-xs"
              >
                Batal
              </button>
            </div>
          ) : null}

          {/* Image Insert Sub-bar (Upload or URL) */}
          {activePopover === "image" ? (
            <div className="flex flex-wrap items-center gap-2 border-b border-[var(--border)] bg-[var(--surface)] px-3 py-2.5 text-xs">
              <input
                ref={fileInputRef}
                type="file"
                accept="image/png,image/jpeg,image/webp"
                className="sr-only"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  e.target.value = "";
                  if (f) void handleUploadInlineImage(f);
                }}
              />
              <button
                type="button"
                disabled={uploadingImage}
                onClick={() => fileInputRef.current?.click()}
                className="tactile-btn tactile-btn-accent min-h-[36px] px-3 py-1.5 text-xs"
              >
                <FaIcon
                  icon={uploadingImage ? "fa-solid fa-spinner" : "fa-solid fa-upload"}
                  spin={uploadingImage}
                />
                <span>{uploadingImage ? "Mengunggah..." : "Upload Gambar"}</span>
              </button>
              <input
                type="text"
                value={imageAlt}
                onChange={(e) => setImageAlt(e.target.value)}
                placeholder="Teks alt gambar (opsional)"
                aria-label="Teks alt gambar"
                className="min-h-[36px] w-44 rounded-lg border border-[var(--border)] bg-[var(--bg)] px-3 text-xs text-[var(--text)]"
              />
              <input
                type="url"
                value={imageUrl}
                onChange={(e) => {
                  setImageUrl(e.target.value);
                  setSubError(null);
                }}
                placeholder="Atau tempel URL /uploads/..."
                aria-label="URL gambar"
                className="min-h-[36px] flex-1 rounded-lg border border-[var(--border)] bg-[var(--bg)] px-3 text-xs text-[var(--text)]"
              />
              <button
                type="button"
                onClick={insertImageByUrl}
                className="tactile-btn min-h-[36px] px-3 py-1.5 text-xs"
              >
                Sisipkan URL
              </button>
            </div>
          ) : null}

          {subError ? (
            <p role="alert" className="border-b border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-400">
              {subError}
            </p>
          ) : null}

          {/* TipTap WYSIWYG Canvas sharing exact public .markdown-prose CSS */}
          <EditorContent editor={editor} className="tiptap-editor markdown-prose" />
        </div>
      )}
    </div>
  );
}
