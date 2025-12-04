// LearnLynk Tech Test - Task 3: Edge Function create-task

// Deno + Supabase Edge Functions style
// Docs reference: https://supabase.com/docs/guides/functions
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL") ?? "";
const SUPABASE_SERVICE_ROLE_KEY =
  Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";

if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY) {
  console.error(
    "Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY in environment"
  );
}

const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, {
  auth: { persistSession: false },
});

type CreateTaskPayload = {
  application_id: string;
  task_type: string;
  due_at: string;
};

const VALID_TYPES = ["call", "email", "review"];

serve(async (req: Request) => {
  if (req.method !== "POST") {
    return new Response(JSON.stringify({ error: "Method not allowed" }), {
      status: 405,
      headers: { "Content-Type": "application/json" },
    });
  }

  try {
    const body = (await req.json()) as Partial<CreateTaskPayload>;
    const { application_id, task_type, due_at } = body;

    // TODO: validate application_id, task_type, due_at
    // - check task_type in VALID_TYPES
    // - parse due_at and ensure it's in the future

    if (!application_id || !task_type || !due_at) {
      return new Response(
        JSON.stringify({ error: "Missing required fields" }),
        { status: 400 }
      );
    }

    if (!VALID_TYPES.includes(task_type)) {
      return new Response(JSON.stringify({ error: "Invalid task_type" }), {
        status: 400,
      });
    }

    const dueDate = new Date(due_at);
    if (Number.isNaN(dueDate.getTime())) {
      return new Response(
        JSON.stringify({ error: "Invalid due_at timestamp" }),
        {
          status: 400,
          headers: { "Content-Type": "application/json" },
        }
      );
    }

    if (dueDate.getTime() <= Date.now()) {
      return new Response(
        JSON.stringify({ error: "due_at must be a future timestamp" }),
        {
          status: 400,
          headers: { "Content-Type": "application/json" },
        }
      );
    }

    // TODO: insert into tasks table using supabase client

    // Example:
    // const { data, error } = await supabase
    //   .from("tasks")
    //   .insert({ ... })
    //   .select()
    //   .single();

    // TODO: handle error and return appropriate status code

    // Example successful response:
    // return new Response(JSON.stringify({ success: true, task_id: data.id }), {
    //   status: 200,
    //   headers: { "Content-Type": "application/json" },
    // });

    const { data: appData, error: appErr } = await supabase
      .from("applications")
      .select("id, tenant_id")
      .eq("id", application_id)
      .single();

    if (appErr) {
      console.error("Application lookup error:", appErr);
      return new Response(
        JSON.stringify({
          error: "Invalid application_id or application not found",
        }),
        {
          status: 400,
          headers: { "Content-Type": "application/json" },
        }
      );
    }

    // Optional: capture "created_by" from caller JWT (if frontend sends Authorization header)
    // The function is using the service role key to insert; however we can call supabase.auth.getUser(token)
    // to resolve the user id for auditing. This part is optional.
   
    let created_by: string | null = null;
   
    const authHeader =
      req.headers.get("authorization")?.split("Bearer ")[1] ??
      req.headers.get("Authorization")?.split(" ")[1];
    if (authHeader) {
      try {
        const userResp = await supabase.auth.getUser(authHeader);
        if (!userResp.error && userResp.data?.user) {
          created_by = userResp.data.user.id;
        }
      } catch (err) {
        // ignore errors here — this is best-effort only
        console.warn("Failed to resolve caller user id:", err);
      }
    }

    // Build insert payload; add created_by if available.
    const insertPayload: any = {
      application_id,
      type: task_type,
      due_at: dueDate.toISOString(),
      tenant_id: appData.tenant_id,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };
    if (created_by) insertPayload.created_by = created_by;

    // Insert task and return id
    const { data: insertData, error: insertErr } = await supabase
      .from("tasks")
      .insert([insertPayload])
      .select("id")
      .single();

    if (insertErr) {
      console.error("Insert task error:", insertErr);
      return new Response(JSON.stringify({ error: "Failed to create task" }), {
        status: 500,
        headers: { "Content-Type": "application/json" },
      });
    }

    return new Response(
      JSON.stringify({ success: true, task_id: insertData.id }),
      {
        status: 200,
        headers: { "Content-Type": "application/json" },
      }
    );
  } catch (err) {
    console.error(err);
    return new Response(JSON.stringify({ error: "Internal server error" }), {
      status: 500,
      headers: { "Content-Type": "application/json" },
    });
  }
});
