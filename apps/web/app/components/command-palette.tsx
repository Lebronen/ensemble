import { LOCALES } from "@app/shared/i18n";
import { Command } from "cmdk";
import { Languages } from "lucide-react";
import { useEffect, useState } from "react";
import { useNavigate, useSubmit } from "react-router";
import { useChangeLocale } from "~/components/language-select";
import { useI18n } from "~/lib/i18n";
import type { NavItem } from "~/lib/navigation";

export function CommandPalette({ items }: { items: NavItem[] }) {
  const [open, setOpen] = useState(false);
  const navigate = useNavigate();
  const submit = useSubmit();
  const { t, locale } = useI18n();
  const changeLocale = useChangeLocale();

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setOpen((current) => !current);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  function run(item: NavItem) {
    setOpen(false);
    if (item.to !== undefined) navigate(item.to);
    else submit(null, { method: "post", action: item.post });
  }

  return (
    <Command.Dialog
      open={open}
      onOpenChange={setOpen}
      label={t("common.palette.label")}
      overlayClassName="fixed inset-0 bg-black/60"
      contentClassName="fixed left-1/2 top-[15%] w-[min(560px,calc(100vw-32px))] -translate-x-1/2 overflow-hidden rounded-xl border border-line bg-panel text-ink shadow-2xl"
    >
      <Command.Input
        placeholder={t("common.palette.placeholder")}
        className="w-full border-b border-line bg-transparent px-4 py-3 outline-none"
      />
      <Command.List className="max-h-80 overflow-y-auto p-2">
        <Command.Empty className="p-3 text-sm text-muted">
          {t("common.palette.empty")}
        </Command.Empty>
        {items.map((item) => (
          <Command.Item
            key={item.label}
            value={t(item.label)}
            onSelect={() => run(item)}
            className="flex cursor-pointer items-center gap-3 rounded-md px-3 py-2 text-sm data-[selected=true]:bg-line"
          >
            <item.icon size={16} />
            {t(item.label)}
          </Command.Item>
        ))}
        {LOCALES.filter((l) => l.id !== locale).map((l) => (
          <Command.Item
            key={l.id}
            // Trouvable par le nom de la langue dans sa propre écriture et par son code (« en »).
            value={`${t("common.palette.language", { name: l.name })} ${l.id}`}
            onSelect={() => {
              setOpen(false);
              changeLocale(l.id);
            }}
            className="flex cursor-pointer items-center gap-3 rounded-md px-3 py-2 text-sm data-[selected=true]:bg-line"
          >
            <Languages size={16} />
            <span>
              {t("common.palette.language", { name: "" })}
              <span lang={l.id} dir={l.dir}>
                {l.name}
              </span>
            </span>
          </Command.Item>
        ))}
      </Command.List>
    </Command.Dialog>
  );
}
