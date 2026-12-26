import { useEffect, useRef, useState } from "react";
import {
  adminListMediaGroups,
  adminListGroupPhotos,
  adminSearchStockPhotos,
  adminUploadStockPhoto,
  adminDeleteStockPhoto,
} from "@/lib/admin-media.functions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { ImageCropper } from "@/components/ui/image-cropper";
import { ImagePlus, Trash2, Search } from "lucide-react";
import { toast } from "sonner";
import { errorMessage } from "@/lib/utils";

type Group = Awaited<ReturnType<typeof adminListMediaGroups>>[number];
type GroupPhotos = Awaited<ReturnType<typeof adminListGroupPhotos>>;
type SearchHit = Awaited<ReturnType<typeof adminSearchStockPhotos>>[number];

/** The "environment" editor the designated admin account gets — add or
 *  remove photos for any shop cuisine/category's picker, one group at a
 *  time, without touching code. Only ever shows the curated stock library
 *  (built-in + admin-added) — never a real shopkeeper's own uploaded
 *  documents/photos. */
export function MediaPanel() {
  const [groups, setGroups] = useState<Group[]>([]);
  const [selected, setSelected] = useState<string>("");
  const [groupPhotos, setGroupPhotos] = useState<GroupPhotos | null>(null);
  const [query, setQuery] = useState("");
  const [searchHits, setSearchHits] = useState<SearchHit[] | null>(null);
  const [pendingFile, setPendingFile] = useState<File | null>(null);
  const [cropOpen, setCropOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const loadGroups = async () => {
    const rows = await adminListMediaGroups();
    setGroups(rows);
    if (!selected && rows.length > 0) setSelected(`${rows[0].kind}:${rows[0].key}`);
  };
  useEffect(() => {
    void loadGroups();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const [kind, key] = selected.split(":") as ["cuisine" | "category" | undefined, string];

  const loadGroupPhotos = async () => {
    if (!kind || !key) return;
    const data = await adminListGroupPhotos({ data: { kind, group_key: key } });
    setGroupPhotos(data);
  };
  useEffect(() => {
    void loadGroupPhotos();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selected]);

  useEffect(() => {
    const q = query.trim();
    if (!q) {
      setSearchHits(null);
      return;
    }
    const t = setTimeout(() => {
      void adminSearchStockPhotos({ data: { q } }).then(setSearchHits);
    }, 250);
    return () => clearTimeout(t);
  }, [query]);

  const onFileChosen = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (!f) return;
    setPendingFile(f);
    setCropOpen(true);
    e.target.value = "";
  };

  const upload = async (dataUrl: string, rawLabel: string) => {
    if (!kind || !key) return;
    const finalLabel =
      rawLabel.trim() || groups.find((g) => g.kind === kind && g.key === key)?.label || "Photo";
    setBusy(true);
    try {
      await adminUploadStockPhoto({ data: { kind, group_key: key, label: finalLabel, dataUrl } });
      toast.success("Photo added");
      await Promise.all([loadGroups(), loadGroupPhotos()]);
    } catch (err) {
      toast.error(errorMessage(err, "Failed to upload photo"));
    } finally {
      setBusy(false);
    }
  };

  const remove = async (id: string) => {
    setBusy(true);
    try {
      await adminDeleteStockPhoto({ data: { id } });
      toast.success("Photo removed");
      await Promise.all([loadGroups(), loadGroupPhotos()]);
    } catch (err) {
      toast.error(errorMessage(err, "Failed to remove photo"));
    } finally {
      setBusy(false);
    }
  };

  const cuisineGroups = groups.filter((g) => g.kind === "cuisine");
  const categoryGroups = groups.filter((g) => g.kind === "category");

  return (
    <div className="space-y-6">
      <div className="relative">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search photos by label…"
          className="pl-9"
        />
      </div>

      {searchHits !== null ? (
        <div>
          <p className="mb-3 text-sm font-semibold text-muted-foreground">
            {searchHits.length} result{searchHits.length === 1 ? "" : "s"}
          </p>
          <div className="grid grid-cols-3 gap-3 sm:grid-cols-4 md:grid-cols-6">
            {searchHits.map((p) => (
              <div key={`${p.kind}:${p.id}`} className="flex flex-col items-center gap-1">
                <div className="h-20 w-20 overflow-hidden rounded-lg border border-border">
                  <img src={p.url} alt={p.label} className="h-full w-full object-cover" />
                </div>
                <span className="truncate text-center text-[11px] text-muted-foreground">
                  {p.label}
                </span>
                <span className="truncate text-center text-[10px] text-muted-foreground/70">
                  {p.groupLabel}
                </span>
              </div>
            ))}
          </div>
        </div>
      ) : (
        <>
          <Select value={selected} onValueChange={setSelected}>
            <SelectTrigger>
              <SelectValue placeholder="Pick an environment" />
            </SelectTrigger>
            <SelectContent>
              {cuisineGroups.length > 0 && (
                <div className="px-2 py-1.5 text-xs font-semibold text-muted-foreground">
                  Cuisines (restaurants/bakeries)
                </div>
              )}
              {cuisineGroups.map((g) => (
                <SelectItem key={`${g.kind}:${g.key}`} value={`${g.kind}:${g.key}`}>
                  {g.label} ({g.staticCount + g.adminCount})
                </SelectItem>
              ))}
              {categoryGroups.length > 0 && (
                <div className="px-2 py-1.5 text-xs font-semibold text-muted-foreground">
                  Shop categories
                </div>
              )}
              {categoryGroups.map((g) => (
                <SelectItem key={`${g.kind}:${g.key}`} value={`${g.kind}:${g.key}`}>
                  {g.label} ({g.staticCount + g.adminCount})
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          {groupPhotos && (
            <div className="space-y-4">
              <div>
                <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  Built-in ({groupPhotos.staticPhotos.length})
                </p>
                <div className="grid grid-cols-3 gap-3 sm:grid-cols-4 md:grid-cols-6">
                  {groupPhotos.staticPhotos.map((p) => (
                    <div key={p.path} className="flex flex-col items-center gap-1">
                      <div className="h-20 w-20 overflow-hidden rounded-lg border border-border">
                        <img src={p.path} alt={p.label} className="h-full w-full object-cover" />
                      </div>
                      <span className="truncate text-center text-[11px] text-muted-foreground">
                        {p.label}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              <div>
                <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  Added by you ({groupPhotos.adminPhotos.length})
                </p>
                <div className="grid grid-cols-3 gap-3 sm:grid-cols-4 md:grid-cols-6">
                  {groupPhotos.adminPhotos.map((p) => (
                    <div key={p.id} className="flex flex-col items-center gap-1">
                      <div className="group relative h-20 w-20 overflow-hidden rounded-lg border border-border">
                        <img src={p.url} alt={p.label} className="h-full w-full object-cover" />
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => remove(p.id)}
                          className="absolute inset-0 flex items-center justify-center bg-black/50 text-white opacity-0 transition-opacity group-hover:opacity-100"
                        >
                          <Trash2 className="h-5 w-5" />
                        </button>
                      </div>
                      <span className="truncate text-center text-[11px] text-muted-foreground">
                        {p.label}
                      </span>
                    </div>
                  ))}
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => fileInputRef.current?.click()}
                    className="flex h-20 w-20 flex-col items-center justify-center gap-1 rounded-lg border border-dashed border-border bg-muted/40 text-muted-foreground"
                  >
                    <ImagePlus className="h-5 w-5" />
                    <span className="text-[10px] font-medium">Add</span>
                  </button>
                </div>
              </div>
            </div>
          )}
        </>
      )}

      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={onFileChosen}
      />
      <ImageCropper
        file={pendingFile}
        open={cropOpen}
        onOpenChange={setCropOpen}
        onCropped={(dataUrl) => {
          const name = window.prompt("Label for this photo?", "") ?? "";
          void upload(dataUrl, name);
        }}
      />
    </div>
  );
}
