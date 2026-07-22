import { supabase } from "./supabaseClient";

// Excludes visually ambiguous characters (0/O, 1/I, etc.)
const CODE_CHARS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

function randomCode(length = 6) {
  let code = "";
  for (let i = 0; i < length; i++) {
    code += CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)];
  }
  return code;
}

// Generates a school join-code, retrying on the rare chance of a collision.
export async function generateUniqueSchoolCode() {
  for (let attempt = 0; attempt < 8; attempt++) {
    const code = randomCode();
    const { data, error } = await supabase.from("schools").select("id").eq("school_code", code).maybeSingle();
    if (error) throw error;
    if (!data) return code;
  }
  throw new Error("Could not generate a unique school code — please try again.");
}
