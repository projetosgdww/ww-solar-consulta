// Edge Function: wwsolar-sellers
// Gestão exclusiva de vendedores (superadmin) e troca obrigatória de senha (próprio vendedor).
// Executa somente no servidor; credenciais administrativas nunca vão ao navegador.
import { createClient } from "npm:@supabase/supabase-js@2.119.0";

const url = Deno.env.get("SUPABASE_URL") || "";
const secret = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || "";
const proposalsApiUrl =
  Deno.env.get("WWSOLAR_PROPOSALS_API_URL") ||
  "https://propostas.wwplatform.com.br/api/technical-share";
const previewPanelOrigin =
  "https://feat-vendedores-propostas-pa.ww-solar.pages.dev";
const previewProposalsApiUrl =
  "https://ww-solar-propostas-preview.pages.dev/api/technical-share";

const origins = new Set(
  (Deno.env.get("WWSOLAR_ALLOWED_ORIGINS") || "")
    .split(",")
    .map((x) => x.trim())
    .filter(Boolean),
);
// Origens exatas permitidas (produção e preview oficial); nunca curinga.
origins.add("https://catalogo.wwplatform.com.br");
origins.add("https://ww-solar.pages.dev");
origins.add("https://feat-vendedores-propostas-pa.ww-solar.pages.dev");

const emailRE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const uuidRE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function reply(
  status: number,
  body: Record<string, unknown>,
  origin: string,
) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
      "Vary": "Origin",
      "X-Content-Type-Options": "nosniff",
      "Access-Control-Allow-Origin": origin,
      "Access-Control-Allow-Headers":
        "authorization, apikey, content-type, x-client-info",
      "Access-Control-Allow-Methods": "POST,OPTIONS",
    },
  });
}

function generateProvisionalPassword(): string {
  // 72 bits reais de aleatoriedade: prefixo transitório + 12 caracteres aleatórios.
  const bytes = crypto.getRandomValues(new Uint8Array(9));
  const random = btoa(String.fromCharCode(...bytes))
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=/g, "");
  return "GDWW-" + random.slice(0, 6) + "-" + random.slice(6);
}

function accessUrlForOrigin(origin: string): string {
  if (origin === "https://catalogo.wwplatform.com.br") {
    return "https://catalogo.wwplatform.com.br/admin";
  }
  return origin + "/admin";
}

async function verifySuperAdmin(
  token: string,
  origin: string,
): Promise<{ ok: boolean; status: number; error?: string }> {
  const endpoint =
    origin === previewPanelOrigin ? previewProposalsApiUrl : proposalsApiUrl;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 12000);
  try {
    const res = await fetch(endpoint, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": "Bearer " + token,
      },
      body: JSON.stringify({ action: "session" }),
      redirect: "manual",
      signal: controller.signal,
    });
    if (res.status === 401 || res.status === 403) {
      return { ok: false, status: 403, error: "superadmin_required" };
    }
    if (!res.ok) {
      return { ok: false, status: 503, error: "superadmin_check_unavailable" };
    }
    let data: Record<string, unknown>;
    try {
      data = await res.json();
    } catch {
      return { ok: false, status: 503, error: "superadmin_check_invalid" };
    }
    if (data?.authorized !== true) {
      return { ok: false, status: 403, error: "superadmin_required" };
    }
    if (typeof data?.isSuperAdmin === "boolean") {
      return data.isSuperAdmin
        ? { ok: true, status: 200 }
        : { ok: false, status: 403, error: "superadmin_required" };
    }
    // Compatibilidade com versões do serviço de propostas que ainda não expõem isSuperAdmin em session:
    // consulta o mesmo gate de superadmin (technical_history_admins) no endpoint de histórico.
    const hist = await fetch(endpoint, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": "Bearer " + token,
      },
      body: JSON.stringify({ action: "history", offset: 0 }),
      redirect: "manual",
      signal: controller.signal,
    });
    if (hist.status === 401 || hist.status === 403) {
      return { ok: false, status: 403, error: "superadmin_required" };
    }
    if (!hist.ok) {
      return { ok: false, status: 503, error: "superadmin_check_unavailable" };
    }
    return { ok: true, status: 200 };
  } catch {
    return { ok: false, status: 503, error: "superadmin_check_unavailable" };
  } finally {
    clearTimeout(timer);
  }
}

Deno.serve(async (req) => {
  const origin = req.headers.get("origin") || "";
  if (!origin || !origins.has(origin)) {
    return new Response(JSON.stringify({ error: "origin_not_allowed" }), {
      status: 403,
      headers: { "Content-Type": "application/json; charset=utf-8" },
    });
  }
  if (req.method === "OPTIONS") {
    return new Response(null, {
      status: 204,
      headers: {
        "Access-Control-Allow-Origin": origin,
        "Access-Control-Allow-Headers":
          "authorization, apikey, content-type, x-client-info",
        "Access-Control-Allow-Methods": "POST,OPTIONS",
        "Vary": "Origin",
      },
    });
  }
  if (req.method !== "POST") {
    return reply(405, { error: "method_not_allowed" }, origin);
  }
  if (!url || !secret) {
    return reply(503, { error: "server_unconfigured" }, origin);
  }

  const auth = req.headers.get("authorization") || "";
  if (!auth.startsWith("Bearer ")) {
    return reply(401, { error: "unauthorized" }, origin);
  }
  const token = auth.slice(7).trim();
  if (!token) {
    return reply(401, { error: "unauthorized" }, origin);
  }

  const admin = createClient(url, secret, {
    auth: { autoRefreshToken: false, persistSession: false },
  });

  // Consulta servidor a servidor: nunca confiar em role ou ID enviados pelo navegador.
  const { data: identity, error: identityError } =
    await admin.auth.getUser(token);
  if (identityError || !identity?.user) {
    return reply(401, { error: "unauthorized" }, origin);
  }

  let submitted: Record<string, unknown>;
  try {
    submitted = await req.json();
    if (!submitted || typeof submitted !== "object" || Array.isArray(submitted)) {
      return reply(400, { error: "invalid_payload" }, origin);
    }
  } catch {
    return reply(400, { error: "invalid_payload" }, origin);
  }

  const action = String(submitted.action || "");

  // 1) Fluxo do próprio vendedor: troca obrigatória da senha provisória por senha pessoal.
  if (action === "complete_setup") {
    const user = identity.user;
    if (
      user.app_metadata?.wwsolar_role !== "seller" ||
      user.app_metadata?.wwsolar_password_change_required !== true
    ) {
      return reply(403, { error: "not_allowed" }, origin);
    }
    const { data: seller, error: sellerError } = await admin
      .from("wwsolar_sellers")
      .select("user_id, full_name, email, active")
      .eq("user_id", user.id)
      .maybeSingle();
    if (
      sellerError ||
      !seller?.active ||
      seller.email.trim().toLowerCase() !== user.email?.trim().toLowerCase()
    ) {
      return reply(403, { error: "seller_inactive" }, origin);
    }
    const newPassword = submitted.new_password;
    // Proteção mínima mantida: 12 a 128 caracteres, permitindo frase simples de memorizar,
    // sem exigir combinações desnecessárias de símbolos; recusa formato provisório GDWW-.
    if (
      typeof newPassword !== "string" ||
      newPassword.length < 12 ||
      newPassword.length > 128 ||
      newPassword.trim().length < 12 ||
      /^GDWW-/i.test(newPassword)
    ) {
      return reply(400, { error: "invalid_new_password" }, origin);
    }
    // Atualiza a senha pessoal e libera a exigência de troca na MESMA chamada privilegiada.
    const { error: completeError } = await admin.auth.admin.updateUserById(
      user.id,
      {
        password: newPassword,
        app_metadata: {
          ...user.app_metadata,
          wwsolar_role: "seller",
          wwsolar_password_change_required: false,
        },
      },
    );
    if (completeError) {
      return reply(500, { error: "setup_completion_failed" }, origin);
    }
    await admin
      .from("wwsolar_sellers")
      .update({ updated_at: new Date().toISOString() })
      .eq("user_id", user.id);
    return reply(200, { action: "complete_setup", completed: true }, origin);
  }

  // 2) Demais operações: estritamente reservadas ao superadmin validado no servidor.
  if (
    identity.user.app_metadata?.wwsolar_role !== "admin" ||
    String(identity.user.app_metadata?.wwsolar_password_change_required) ===
      "true"
  ) {
    return reply(403, { error: "not_authorized" }, origin);
  }

  const superAdmin = await verifySuperAdmin(token, origin);
  if (!superAdmin.ok) {
    return reply(
      superAdmin.status,
      { error: superAdmin.error || "superadmin_required" },
      origin,
    );
  }

  if (action === "list") {
    const { data: rows, error: listError } = await admin
      .from("wwsolar_sellers")
      .select("user_id, full_name, email, active, created_at, updated_at")
      .order("created_at", { ascending: false })
      .limit(200);
    if (listError || !Array.isArray(rows)) {
      return reply(500, { error: "sellers_list_failed" }, origin);
    }
    const sellers = await Promise.all(
      rows.map(async (row) => {
        let passwordChangeRequired = false;
        try {
          const { data: u } = await admin.auth.admin.getUserById(row.user_id);
          passwordChangeRequired =
            u?.user?.app_metadata?.wwsolar_password_change_required === true;
        } catch {
          // Mantém listagem resiliente mesmo se consulta auxiliar falhar.
        }
        return {
          user_id: row.user_id,
          full_name: row.full_name,
          email: row.email,
          active: row.active === true,
          password_change_required: passwordChangeRequired,
          created_at: row.created_at,
          updated_at: row.updated_at,
        };
      }),
    );
    return reply(
      200,
      { action: "list", sellers, access_url: accessUrlForOrigin(origin) },
      origin,
    );
  }

  if (action === "create") {
    const fullName = String(submitted.full_name || "")
      .trim()
      .replace(/\s+/g, " ");
    const email = String(submitted.email || "")
      .trim()
      .toLowerCase();
    if (fullName.length < 2 || fullName.length > 120) {
      return reply(400, { error: "invalid_full_name" }, origin);
    }
    if (email.length > 254 || !emailRE.test(email)) {
      return reply(400, { error: "invalid_email" }, origin);
    }

    const password = generateProvisionalPassword();
    const { data: created, error: createError } =
      await admin.auth.admin.createUser({
        email,
        password,
        email_confirm: true,
        app_metadata: {
          wwsolar_role: "seller",
          wwsolar_password_change_required: true,
        },
      });
    if (createError || !created?.user) {
      return reply(409, { error: "cannot_create_seller" }, origin);
    }

    const nowIso = new Date().toISOString();
    const { data: inserted, error: insertError } = await admin
      .from("wwsolar_sellers")
      .insert({
        user_id: created.user.id,
        full_name: fullName,
        email,
        active: true,
        created_at: nowIso,
        updated_at: nowIso,
      })
      .select("user_id, full_name, email, active, created_at, updated_at")
      .single();

    if (insertError || !inserted) {
      // Rollback compensatório: nunca deixar usuário autenticável sem registro de vendedor.
      await admin.auth.admin.deleteUser(created.user.id);
      return reply(500, { error: "cannot_activate_seller" }, origin);
    }

    return reply(
      201,
      {
        action: "create",
        seller: {
          ...inserted,
          password_change_required: true,
        },
        password,
        access_url: accessUrlForOrigin(origin),
      },
      origin,
    );
  }

  if (action === "set_active") {
    const userId = String(submitted.user_id || "").trim();
    const active = submitted.active;
    if (!uuidRE.test(userId)) {
      return reply(400, { error: "invalid_user_id" }, origin);
    }
    if (typeof active !== "boolean") {
      return reply(400, { error: "invalid_status" }, origin);
    }

    const { data: seller, error: lookupError } = await admin
      .from("wwsolar_sellers")
      .select("user_id, full_name, email, active")
      .eq("user_id", userId)
      .maybeSingle();
    if (lookupError) {
      return reply(500, { error: "seller_lookup_failed" }, origin);
    }
    if (!seller) {
      return reply(404, { error: "seller_not_found" }, origin);
    }

    const { data: target, error: targetError } =
      await admin.auth.admin.getUserById(userId);
    if (
      targetError ||
      !target?.user ||
      target.user.app_metadata?.wwsolar_role !== "seller"
    ) {
      return reply(409, { error: "seller_identity_not_valid" }, origin);
    }

    const nowIso = new Date().toISOString();
    const { error: upErr } = await admin
      .from("wwsolar_sellers")
      .update({ active, updated_at: nowIso })
      .eq("user_id", userId);
    if (upErr) {
      return reply(500, { error: "seller_update_failed" }, origin);
    }

    // Bloqueia ou libera novos logins/refresh tokens no Auth.
    // Mesmo com JWT já emitido, wwsolar_sellers.active=false bloqueia imediatamente
    // o acesso ao catálogo (RLS) e ao serviço de propostas.
    const { error: authErr } = await admin.auth.admin.updateUserById(userId, {
      ban_duration: active ? "none" : "876000h",
    });
    if (authErr) {
      return reply(500, { error: "seller_auth_update_failed" }, origin);
    }

    return reply(
      200,
      {
        action: "set_active",
        seller: {
          user_id: seller.user_id,
          full_name: seller.full_name,
          email: seller.email,
          active,
          updated_at: nowIso,
        },
      },
      origin,
    );
  }

  if (action === "reset_password") {
    const userId = String(submitted.user_id || "").trim();
    if (!uuidRE.test(userId)) {
      return reply(400, { error: "invalid_user_id" }, origin);
    }

    const { data: seller, error: lookupError } = await admin
      .from("wwsolar_sellers")
      .select("user_id, full_name, email, active")
      .eq("user_id", userId)
      .maybeSingle();
    if (lookupError) {
      return reply(500, { error: "seller_lookup_failed" }, origin);
    }
    if (!seller) {
      return reply(404, { error: "seller_not_found" }, origin);
    }
    if (!seller.active) {
      return reply(409, { error: "seller_inactive" }, origin);
    }

    const { data: target, error: targetError } =
      await admin.auth.admin.getUserById(userId);
    if (
      targetError ||
      !target?.user ||
      target.user.app_metadata?.wwsolar_role !== "seller"
    ) {
      return reply(409, { error: "seller_identity_not_valid" }, origin);
    }

    const password = generateProvisionalPassword();
    const { error: rotateError } = await admin.auth.admin.updateUserById(
      userId,
      {
        password,
        ban_duration: "none",
        app_metadata: {
          ...target.user.app_metadata,
          wwsolar_role: "seller",
          wwsolar_password_change_required: true,
        },
      },
    );
    if (rotateError) {
      return reply(500, { error: "password_rotation_failed" }, origin);
    }

    const nowIso = new Date().toISOString();
    await admin
      .from("wwsolar_sellers")
      .update({ updated_at: nowIso })
      .eq("user_id", userId);

    return reply(
      200,
      {
        action: "reset_password",
        seller: {
          user_id: seller.user_id,
          full_name: seller.full_name,
          email: seller.email,
          active: true,
          password_change_required: true,
          updated_at: nowIso,
        },
        password,
        access_url: accessUrlForOrigin(origin),
      },
      origin,
    );
  }

  return reply(400, { error: "invalid_action" }, origin);
});
