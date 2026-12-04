import { useEffect, useState, type FormEvent } from 'react';
import { useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { EditorContent, useEditor } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import Placeholder from '@tiptap/extension-placeholder';
import { Pin, Plus, Trash2 } from 'lucide-react';
import { Button } from '../../components/ui/Button.js';
import { ConflictDialog } from '../../components/ui/ConflictDialog.js';
import { ApiClientError, apiFetch } from '../../lib/api.js';
import { useMe } from '../auth/queries.js';
import { useSocket } from '../sync/SocketProvider.js';

interface NoteItem {
  id: string;
  groupId: string;
  eventId: string | null;
  title: string;
  content: Record<string, unknown>;
  plainText: string;
  pinned: boolean;
  version: number;
  updatedAt: string;
}

export function NotesPage() {
  const { groupId } = useParams<{ groupId: string }>();
  const qc = useQueryClient();
  const { data: me } = useMe();
  const { noteEditing, emitNoteEditing } = useSocket();

  const [searchQ, setSearchQ] = useState('');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [title, setTitle] = useState('');
  const [newNoteTitle, setNewNoteTitle] = useState('');
  const [conflictNote, setConflictNote] = useState<NoteItem | null>(null);

  const { data: notes = [], isLoading } = useQuery({
    queryKey: ['group', groupId, 'notes', searchQ],
    enabled: Boolean(groupId),
    queryFn: async () => {
      const qs = searchQ ? `?q=${encodeURIComponent(searchQ)}` : '';
      const res = await apiFetch<{ items: NoteItem[] }>(
        `/api/v1/groups/${groupId}/notes${qs}`,
      );
      return res.items;
    },
  });

  const selected = notes.find((n) => n.id === selectedId) ?? notes[0] ?? null;

  const editor = useEditor({
    extensions: [
      StarterKit,
      Placeholder.configure({ placeholder: 'Write shared hackathon notes...' }),
    ],
    content: selected?.content ?? { type: 'doc', content: [] },
    onFocus: () => {
      if (groupId && selected) emitNoteEditing(groupId, selected.id, true);
    },
    onBlur: () => {
      if (groupId && selected) emitNoteEditing(groupId, selected.id, false);
    },
  });

  useEffect(() => {
    if (selected) {
      setTitle(selected.title);
      if (editor) {
        editor.commands.setContent(selected.content);
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selected?.id]);

  const createNote = useMutation({
    mutationFn: (noteTitle: string) =>
      apiFetch<{ note: NoteItem }>(`/api/v1/groups/${groupId}/notes`, {
        method: 'POST',
        body: JSON.stringify({ title: noteTitle, content: { type: 'doc', content: [] } }),
      }),
    onSuccess: (data) => {
      qc.invalidateQueries({ queryKey: ['group', groupId, 'notes'] });
      setSelectedId(data.note.id);
    },
  });

  const updateNote = useMutation({
    mutationFn: (payload: {
      id: string;
      version: number;
      title?: string;
      content?: Record<string, unknown>;
      plainText?: string;
      pinned?: boolean;
    }) => {
      const { id, ...body } = payload;
      return apiFetch<{ note: NoteItem }>(`/api/v1/groups/${groupId}/notes/${id}`, {
        method: 'PATCH',
        body: JSON.stringify(body),
      });
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['group', groupId, 'notes'] });
    },
  });

  const deleteNote = useMutation({
    mutationFn: (id: string) =>
      apiFetch(`/api/v1/groups/${groupId}/notes/${id}`, { method: 'DELETE' }),
    onSuccess: () => {
      setSelectedId(null);
      qc.invalidateQueries({ queryKey: ['group', groupId, 'notes'] });
    },
  });

  const handleCreate = async (e: FormEvent) => {
    e.preventDefault();
    if (!newNoteTitle.trim()) return;
    await createNote.mutateAsync(newNoteTitle.trim());
    setNewNoteTitle('');
  };

  const handleSave = async (overrideVersion?: number) => {
    if (!selected || !editor) return;
    try {
      await updateNote.mutateAsync({
        id: selected.id,
        version: overrideVersion ?? selected.version,
        title: title.trim() || selected.title,
        content: editor.getJSON() as Record<string, unknown>,
        plainText: editor.getText(),
      });
      setConflictNote(null);
    } catch (err) {
      if (err instanceof ApiClientError && err.status === 409) {
        const current = (err.details as { current?: NoteItem } | undefined)?.current;
        if (current) setConflictNote(current);
      }
    }
  };

  const editorsNow = selected
    ? (noteEditing[selected.id] ?? []).filter((uid) => uid !== me?.id)
    : [];

  return (
    <div className="max-w-5xl mx-auto p-4 md:p-6 grid grid-cols-1 md:grid-cols-3 gap-5">
      <div className="space-y-3">
        <input
          type="search"
          value={searchQ}
          onChange={(e) => setSearchQ(e.target.value)}
          placeholder="Search notes..."
          className="w-full rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-1.5 text-xs"
        />

        <form onSubmit={handleCreate} className="flex gap-2">
          <input
            type="text"
            value={newNoteTitle}
            onChange={(e) => setNewNoteTitle(e.target.value)}
            placeholder="New note title..."
            className="flex-1 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2.5 py-1.5 text-xs"
          />
          <Button type="submit" size="sm">
            <Plus className="w-4 h-4" />
          </Button>
        </form>

        {isLoading && <p className="text-xs text-[var(--text-muted)]">Loading notes...</p>}

        <div className="space-y-1.5">
          {notes.map((n) => (
            <button
              key={n.id}
              type="button"
              onClick={() => setSelectedId(n.id)}
              className={`w-full text-left rounded-lg border px-3 py-2.5 text-xs space-y-1 cursor-pointer ${
                selected?.id === n.id
                  ? 'border-[var(--accent)] bg-[var(--surface-2)]'
                  : 'border-[var(--border)] bg-[var(--surface)] hover:bg-[var(--surface-2)]'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-medium truncate">{n.title}</span>
                {n.pinned && <Pin className="w-3 h-3 text-[var(--accent)] shrink-0" />}
              </div>
              <p className="text-[11px] text-[var(--text-muted)] truncate">
                {n.plainText || 'Empty note'}
              </p>
            </button>
          ))}
        </div>
      </div>

      <div className="md:col-span-2">
        {!selected ? (
          <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-8 text-center text-sm text-[var(--text-muted)]">
            Create or select a note to start writing.
          </div>
        ) : (
          <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="flex-1 text-base font-semibold bg-transparent border-b border-transparent focus:border-[var(--accent)] outline-none py-1"
              />
              <div className="flex items-center gap-1.5">
                {editorsNow.length > 0 && (
                  <span className="text-[11px] text-[var(--warn)]">
                    Someone is editing...
                  </span>
                )}
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() =>
                    updateNote.mutate({
                      id: selected.id,
                      version: selected.version,
                      pinned: !selected.pinned,
                    })
                  }
                  aria-label="Pin note"
                >
                  <Pin
                    className={`w-4 h-4 ${
                      selected.pinned ? 'text-[var(--accent)] fill-current' : ''
                    }`}
                  />
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => deleteNote.mutate(selected.id)}
                  aria-label="Delete note"
                >
                  <Trash2 className="w-4 h-4 text-[var(--danger)]" />
                </Button>
                <Button size="sm" onClick={() => handleSave()} disabled={updateNote.isPending}>
                  {updateNote.isPending ? 'Saving...' : 'Save'}
                </Button>
              </div>
            </div>

            <div className="min-h-[260px] rounded-lg border border-[var(--border)] bg-[var(--bg)] p-3 text-sm prose prose-sm max-w-none">
              <EditorContent editor={editor} />
            </div>
          </div>
        )}
      </div>

      <ConflictDialog
        open={Boolean(conflictNote)}
        onReloadTheirs={() => {
          if (conflictNote && editor) {
            setTitle(conflictNote.title);
            editor.commands.setContent(conflictNote.content);
            qc.invalidateQueries({ queryKey: ['group', groupId, 'notes'] });
            setConflictNote(null);
          }
        }}
        onApplyMine={() => {
          if (conflictNote) {
            handleSave(conflictNote.version);
          }
        }}
        onCancel={() => setConflictNote(null)}
      />
    </div>
  );
}
