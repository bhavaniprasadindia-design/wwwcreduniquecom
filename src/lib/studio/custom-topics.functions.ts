import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { z } from "zod";

export type CustomTopic = {
  id: string;
  product_line: string;
  topic: string;
  created_by: string;
  created_at: string;
};

export const listCustomTopics = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data, error } = await context.supabase
      .from("studio_custom_topics")
      .select("id, product_line, topic, created_by, created_at")
      .order("created_at", { ascending: false });
    if (error) throw new Error(error.message);
    return (data ?? []) as CustomTopic[];
  });

export const addCustomTopic = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) =>
    z
      .object({
        product_line: z.string().min(1).max(200),
        topic: z.string().min(1).max(2000),
      })
      .parse(input),
  )
  .handler(async ({ data, context }) => {
    const { data: row, error } = await context.supabase
      .from("studio_custom_topics")
      .insert({
        product_line: data.product_line,
        topic: data.topic.trim(),
        created_by: context.userId,
      })
      .select("id, product_line, topic, created_by, created_at")
      .single();
    if (error) {
      if ((error as { code?: string }).code === "23505") {
        throw new Error("This topic is already saved.");
      }
      throw new Error(error.message);
    }
    return row as CustomTopic;
  });

export const deleteCustomTopic = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) =>
    z.object({ id: z.string().uuid() }).parse(input),
  )
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase
      .from("studio_custom_topics")
      .delete()
      .eq("id", data.id);
    if (error) throw new Error(error.message);
    return { ok: true };
  });
