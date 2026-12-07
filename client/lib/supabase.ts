import { createClient } from '@supabase/supabase-js';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

if (!supabaseUrl || !supabaseAnonKey) {
  throw new Error('Missing Supabase configuration. Check your .env file.');
}

export const supabase = createClient(supabaseUrl, supabaseAnonKey);

export type Database = {
  public: {
    Tables: {
      user_chefs: {
        Row: {
          id: string;
          cin: string;
          first_name: string;
          last_name: string;
          date_of_birth: string | null;
          phone: string;
          role: string;
          password_hash: string;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          cin: string;
          first_name: string;
          last_name: string;
          date_of_birth?: string | null;
          phone: string;
          role: string;
          password_hash: string;
        };
      };
      reports: {
        Row: {
          id: string;
          title: string | null;
          location: string | null;
          time: string | null;
          objective: string | null;
          participants_boys: number | null;
          participants_girls: number | null;
          leaders_count: number | null;
          responsible: string | null;
          category: string | null;
          beneficiary: string | null;
          description_original: string | null;
          description_reformulated: string | null;
          evaluation_positive: string | null;
          evaluation_negative: string | null;
          recommendations: string | null;
          pdf_url: string | null;
          created_at: string;
          unit_logo: string | null;
        };
      };
      daily_camp_reports: {
        Row: {
          id: string;
          report_date: string | null;
          patrol_id: number | null;
          morning_program_rating: string | null;
          evening_program_rating: string | null;
          night_program_rating: string | null;
          nutrition_rating: string | null;
          relationships_rating: string | null;
          general_notes: string | null;
          created_at: string;
          updated_at: string;
        };
      };
    };
  };
};
