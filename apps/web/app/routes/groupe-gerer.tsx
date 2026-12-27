import {
  BAND_BIO_MAX_LENGTH,
  BAND_NAME_MAX_LENGTH,
  bandSchema,
  GENRES,
  INSTRUMENTS,
  inviteMemberSchema,
  namedMemberSchema,
} from "@app/shared";
import {
  ArrowLeft,
  ShieldCheck,
  ShieldOff,
  Trash2,
  UserPlus,
} from "lucide-react";
import { data, Form, Link, redirect, useNavigation } from "react-router";
import { z } from "zod";
import { CityField } from "~/components/city-field";
import { Alert, ChipGroup, TextAreaField, TextField } from "~/components/form";
import { MediaManager } from "~/components/media-manager";
import { useOptions } from "~/components/musical-fields";
import {
  buttonClass,
  PageHeader,
  Pill,
  Section,
  Select,
} from "~/components/page";
import {
  bandMembers,
  getBand,
  memberName,
  myContacts,
  rpcError,
  UUID,
} from "~/lib/bands.server";
import { list, text } from "~/lib/forms";
import { getCommune, toPoint } from "~/lib/geo.server";
import { metaI18n, useI18n } from "~/lib/i18n";
import { deleteAllBandFiles, mediaByBand } from "~/lib/media.server";
import { MINUTE, withinLimits } from "~/lib/rate-limit.server";
import { assertSameOrigin } from "~/lib/security.server";
import { requireUser } from "~/lib/supabase.server";
import type { Route } from "./+types/groupe-gerer";

type Intent = "update" | "invite" | "add-named" | "remove" | "role" | "delete";
type Result = {
  intent: Intent;
  ok: boolean;
  message?: string;
  errors?: Partial<Record<string, string[]>>;
};

export const meta: Route.MetaFunction = ({ data, matches }) => {
  const { t } = metaI18n(matches);
  return [
    {
      title: data
        ? t("bands.manage.title", { name: data.band.name })
        : t("bands.manage.fallbackTitle"),
    },
  ];
};

async function requireAdmin(request: Request, bandId: string) {
  const session = await requireUser(request);
  const band = await getBand(session.supabase, bandId);
  if (!band) throw data("Groupe introuvable", { status: 404 });
  const { data: isAdmin } = await session.supabase.rpc("is_band_admin", {
    p_band: band.id,
  });
  if (isAdmin !== true)
    throw redirect(`/groupes/${band.id}`, { headers: session.headers });
  return { ...session, band };
}

export async function loader({ request, params }: Route.LoaderArgs) {
  const { supabase, user, headers, band } = await requireAdmin(
    request,
    params.id ?? "",
  );
  const [members, media, contacts] = await Promise.all([
    bandMembers(supabase, band.id),
    mediaByBand(supabase, [band.id]),
    myContacts(supabase),
  ]);
  const inBand = new Set(members.map((m) => m.profile_id));
  return data(
    {
      band,
      me: user.id,
      created: new URL(request.url).searchParams.get("info") === "cree",
      media: media[band.id] ?? [],
      members: members.map((m) => ({
        id: m.id,
        name: memberName(m),
        instruments: m.instruments,
        role: m.role,
        status: m.status,
        isMe: m.profile_id === user.id,
        hasAccount: m.profile_id !== null,
      })),
      contacts: contacts.filter((c) => !inBand.has(c.id)),
    },
    { headers },
  );
}

export async function action({ request, params }: Route.ActionArgs) {
  assertSameOrigin(request);
  const { supabase, user, headers, band } = await requireAdmin(
    request,
    params.id ?? "",
  );
  const formData = await request.formData();
  const intent = text(formData, "intent") as Intent;
  const reply = (result: Omit<Result, "intent">, status = 200) =>
    data<Result>({ intent, ...result }, { status, headers });
  if (!withinLimits([[`bands:${user.id}`, 60, 10 * MINUTE]]))
    return reply(
      {
        ok: false,
        message: "bands.tooMany",
      },
      429,
    );

  switch (intent) {
    case "update": {
      const parsed = bandSchema.safeParse({
        name: text(formData, "name"),
        bio: text(formData, "bio"),
        genres: list(formData, "genres"),
        seeking: list(formData, "seeking"),
        cityCode: text(formData, "cityCode"),
      });
      if (!parsed.success)
        return reply(
          {
            ok: false,
            message: "bands.manage.fixFields",
            errors: z.flattenError(parsed.error).fieldErrors,
          },
          400,
        );
      const input = parsed.data;
      let cityUpdate = {};
      if (input.cityCode !== band.city_code) {
        const commune = await getCommune(input.cityCode);
        if (!commune)
          return reply(
            {
              ok: false,
              errors: {
                cityCode: ["bands.new.cityNotFound"],
              },
            },
            400,
          );
        cityUpdate = {
          city: commune.name,
          city_code: commune.code,
          location: toPoint(commune),
        };
      }
      const { error } = await supabase
        .from("bands")
        .update({
          name: input.name,
          bio: input.bio,
          genres: input.genres,
          seeking: input.seeking,
          ...cityUpdate,
        })
        .eq("id", band.id);
      return error
        ? reply({ ok: false, message: rpcError(error) }, 400)
        : reply({ ok: true, message: "bands.manage.saved" });
    }
    case "invite": {
      const parsed = inviteMemberSchema.safeParse({
        profileId: text(formData, "profileId"),
        instruments: [],
      });
      if (!parsed.success)
        return reply({ ok: false, message: "bands.manage.choosePerson" }, 400);
      const { data: profile } = await supabase
        .from("profiles")
        .select("instruments")
        .eq("id", parsed.data.profileId)
        .maybeSingle<{ instruments: string[] }>();
      const { error } = await supabase.rpc("invite_band_member", {
        p_band: band.id,
        p_profile: parsed.data.profileId,
        p_instruments: profile?.instruments ?? [],
      });
      return error
        ? reply({ ok: false, message: rpcError(error) }, 400)
        : reply({ ok: true, message: "bands.manage.inviteSent" });
    }
    case "add-named": {
      const instrument = text(formData, "instrument");
      const parsed = namedMemberSchema.safeParse({
        name: text(formData, "name"),
        instruments: instrument ? [instrument] : [],
      });
      if (!parsed.success)
        return reply(
          { ok: false, errors: z.flattenError(parsed.error).fieldErrors },
          400,
        );
      const { error } = await supabase.rpc("add_named_band_member", {
        p_band: band.id,
        p_name: parsed.data.name,
        p_instruments: parsed.data.instruments,
      });
      return error
        ? reply({ ok: false, message: rpcError(error) }, 400)
        : reply({ ok: true, message: "bands.manage.memberAdded" });
    }
    case "remove":
    case "role": {
      const member = text(formData, "member");
      if (!UUID.test(member))
        return reply({ ok: false, message: "bands.invalid" }, 400);
      const { error } =
        intent === "remove"
          ? await supabase.rpc("remove_band_member", { p_member: member })
          : await supabase.rpc("set_band_member_role", {
              p_member: member,
              p_role: text(formData, "role") === "admin" ? "admin" : "member",
            });
      return error
        ? reply({ ok: false, message: rpcError(error) }, 400)
        : reply({ ok: true });
    }
    case "delete": {
      if (text(formData, "confirmation").trim() !== band.name) {
        return reply(
          {
            ok: false,
            errors: { confirmation: ["bands.manage.retypeName"] },
          },
          400,
        );
      }
      // Les fichiers ne sont pas supprimés en cascade par la base : on les efface d'abord.
      await deleteAllBandFiles(supabase, band.id);
      const { error } = await supabase.rpc("delete_band", { p_band: band.id });
      if (error) return reply({ ok: false, message: rpcError(error) }, 400);
      return redirect("/groupes", { headers });
    }
    default:
      return reply({ ok: false, message: "bands.invalid" }, 400);
  }
}

export default function ManageBand({
  loaderData,
  actionData,
}: Route.ComponentProps) {
  const { band, media, members, contacts, created } = loaderData;
  const busy = useNavigation().state === "submitting";
  const result = (intent: Intent) =>
    actionData?.intent === intent ? actionData : undefined;
  const update = result("update");
  const errors = update?.errors ?? {};
  const adminCount = members.filter(
    (m) => m.role === "admin" && m.status === "active",
  ).length;
  const { t, msg, instrument, label, fmt } = useI18n();
  const options = useOptions();

  return (
    <div className="mx-auto max-w-3xl">
      <Link
        to={`/groupes/${band.id}`}
        className="mb-4 inline-flex items-center gap-1 text-sm text-muted hover:text-ink"
      >
        <ArrowLeft size={14} className="rtl:rotate-180" />{" "}
        {t("bands.manage.back")}
      </Link>
      <PageHeader title={t("bands.manage.title", { name: band.name })} />
      {created && !actionData && (
        <div className="mt-6">
          <Alert tone="success">{t("bands.manage.created")}</Alert>
        </div>
      )}
      {actionData?.message &&
        !["update", "invite", "add-named"].includes(actionData.intent) && (
          <div className="mt-6">
            <Alert tone={actionData.ok ? "success" : "error"}>
              {actionData.message}
            </Alert>
          </div>
        )}

      <Section title={t("bands.manage.info")}>
        {update?.message && (
          <Alert tone={update.ok ? "success" : "error"}>{update.message}</Alert>
        )}
        <Form method="post" className="space-y-6" noValidate>
          <input type="hidden" name="intent" value="update" />
          <TextField
            label={t("bands.field.name")}
            name="name"
            required
            maxLength={BAND_NAME_MAX_LENGTH}
            defaultValue={band.name}
            errors={errors.name}
          />
          <CityField
            name="cityCode"
            label={t("bands.field.city")}
            defaultCode={band.city_code ?? ""}
            defaultLabel={band.city ?? ""}
            errors={errors.cityCode}
          />
          <ChipGroup
            legend={t("bands.field.genres")}
            name="genres"
            options={options("genre", GENRES)}
            defaultValue={band.genres}
            errors={errors.genres}
            hint={t("bands.field.genresHint")}
          />
          <ChipGroup
            legend={t("bands.field.seeking")}
            name="seeking"
            options={options("instrument", INSTRUMENTS)}
            defaultValue={band.seeking}
            errors={errors.seeking}
            hint={t("bands.field.seekingHint")}
          />
          <TextAreaField
            label={t("bands.field.bio")}
            name="bio"
            maxLength={BAND_BIO_MAX_LENGTH}
            defaultValue={band.bio}
            errors={errors.bio}
          />
          <button type="submit" disabled={busy} className={buttonClass.primary}>
            {t("bands.manage.save")}
          </button>
        </Form>
      </Section>

      <Section
        title={t("bands.manage.media")}
        description={t("bands.manage.mediaDesc")}
      >
        <MediaManager media={media} owner={{ type: "band", id: band.id }} />
      </Section>

      <Section
        title={t("bands.manage.members")}
        description={t("bands.manage.membersDesc")}
      >
        <ul className="divide-y divide-line rounded-xl border border-line bg-panel">
          {members.map((m) => (
            <li
              key={m.id}
              className="flex flex-wrap items-center justify-between gap-3 px-4 py-3"
            >
              <div>
                <span className="font-medium">
                  {m.name ?? t("bands.memberFallback")}
                </span>
                {m.isMe && (
                  <span className="text-muted"> {t("bands.manage.you")}</span>
                )}
                {m.instruments.length > 0 && (
                  <span className="text-sm text-muted">
                    {" "}
                    ·{" "}
                    {fmt.list(
                      m.instruments.map((i) =>
                        instrument(i).toLocaleLowerCase(),
                      ),
                    )}
                  </span>
                )}
                <div className="mt-1 flex flex-wrap gap-1.5">
                  {m.role === "admin" && (
                    <Pill tone="accent">{t("bands.manage.adminPill")}</Pill>
                  )}
                  {m.status === "invited" && (
                    <Pill>{t("bands.manage.invitedPill")}</Pill>
                  )}
                  {!m.hasAccount && <Pill>{t("bands.manage.noAccount")}</Pill>}
                </div>
              </div>
              {!m.isMe && (
                <div className="flex flex-wrap gap-2">
                  {m.hasAccount && m.status === "active" && (
                    <Form method="post">
                      <input type="hidden" name="member" value={m.id} />
                      <input
                        type="hidden"
                        name="role"
                        value={m.role === "admin" ? "member" : "admin"}
                      />
                      <button
                        type="submit"
                        name="intent"
                        value="role"
                        disabled={
                          busy || (m.role === "admin" && adminCount <= 1)
                        }
                        className={buttonClass.small}
                      >
                        {m.role === "admin" ? (
                          <ShieldOff size={14} />
                        ) : (
                          <ShieldCheck size={14} />
                        )}
                        {m.role === "admin"
                          ? t("bands.manage.unadmin")
                          : t("bands.manage.makeAdmin")}
                      </button>
                    </Form>
                  )}
                  <Form
                    method="post"
                    onSubmit={(e) => {
                      if (
                        !window.confirm(
                          m.status === "invited"
                            ? t("bands.manage.cancelInviteConfirm", {
                                name: m.name ?? "",
                              })
                            : t("bands.manage.removeConfirm", {
                                name: m.name ?? "",
                              }),
                        )
                      )
                        e.preventDefault();
                    }}
                  >
                    <input type="hidden" name="member" value={m.id} />
                    <button
                      type="submit"
                      name="intent"
                      value="remove"
                      disabled={busy}
                      className={buttonClass.small}
                    >
                      <Trash2 size={14} />{" "}
                      {m.status === "invited"
                        ? t("bands.manage.cancelInvite")
                        : t("bands.manage.remove")}
                    </button>
                  </Form>
                </div>
              )}
            </li>
          ))}
        </ul>

        <div className="mt-6 grid gap-6 md:grid-cols-2">
          <Form
            method="post"
            className="space-y-3 rounded-xl border border-line p-4"
          >
            <input type="hidden" name="intent" value="invite" />
            <h3 className="font-medium">{t("bands.manage.inviteTitle")}</h3>
            {contacts.length === 0 ? (
              <p className="text-sm text-muted">
                {t("bands.manage.noContacts")}
              </p>
            ) : (
              <>
                <Select
                  label={t("bands.manage.personToInvite")}
                  name="profileId"
                  defaultValue=""
                >
                  <option value="" disabled>
                    {t("bands.manage.chooseContact")}
                  </option>
                  {contacts.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.first_name}
                    </option>
                  ))}
                </Select>
                <button
                  type="submit"
                  disabled={busy}
                  className={buttonClass.secondary}
                >
                  <UserPlus size={16} /> {t("bands.manage.invite")}
                </button>
              </>
            )}
            {result("invite")?.message && (
              <p
                className={
                  result("invite")?.ok
                    ? "text-sm text-emerald-300"
                    : "text-sm text-red-300"
                }
              >
                {msg(result("invite")?.message ?? "")}
              </p>
            )}
          </Form>

          <Form
            method="post"
            className="space-y-3 rounded-xl border border-line p-4"
            noValidate
          >
            <input type="hidden" name="intent" value="add-named" />
            <h3 className="font-medium">{t("bands.manage.addNamedTitle")}</h3>
            <TextField
              label={t("bands.manage.name")}
              name="name"
              maxLength={50}
              required
              errors={result("add-named")?.errors?.name}
            />
            <Select
              label={t("bands.manage.instrument")}
              name="instrument"
              defaultValue=""
            >
              <option value="">{t("bands.manage.instrumentOptional")}</option>
              {INSTRUMENTS.map((i) => (
                <option key={i.id} value={i.id}>
                  {label("instrument", i.id)}
                </option>
              ))}
            </Select>
            <button
              type="submit"
              disabled={busy}
              className={buttonClass.secondary}
            >
              <UserPlus size={16} /> {t("bands.manage.add")}
            </button>
            {result("add-named")?.message && (
              <p
                className={
                  result("add-named")?.ok
                    ? "text-sm text-emerald-300"
                    : "text-sm text-red-300"
                }
              >
                {msg(result("add-named")?.message ?? "")}
              </p>
            )}
          </Form>
        </div>
      </Section>

      <Section
        title={t("bands.manage.deleteTitle")}
        description={t("bands.manage.deleteDesc")}
      >
        <Form
          method="post"
          className="space-y-3 rounded-xl border border-red-500/40 p-4"
          noValidate
        >
          <input type="hidden" name="intent" value="delete" />
          <TextField
            label={t("bands.manage.retypeLabel", { name: band.name })}
            name="confirmation"
            autoComplete="off"
            errors={result("delete")?.errors?.confirmation}
          />
          <button type="submit" disabled={busy} className={buttonClass.danger}>
            <Trash2 size={16} /> {t("bands.manage.deleteTitle")}
          </button>
        </Form>
      </Section>
    </div>
  );
}
