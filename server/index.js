import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import { createClient } from '@supabase/supabase-js';

dotenv.config();

const app = express();
const port = process.env.PORT || 3001;

app.use(cors());
app.use(express.json());

const supabaseUrl = process.env.VITE_SUPABASE_URL;
const supabaseAnonKey = process.env.VITE_SUPABASE_ANON_KEY;

if (!supabaseUrl || !supabaseAnonKey) {
  console.error('Missing Supabase environment variables');
  process.exit(1);
}

const supabase = createClient(supabaseUrl, supabaseAnonKey);

// Helper to create authenticated supabase client
const getAuthClient = (req) => {
  const token = req.headers.authorization?.split(' ')[1];
  if (!token) throw new Error('Missing Authorization header');
  return createClient(supabaseUrl, supabaseAnonKey, {
    global: { headers: { Authorization: `Bearer ${token}` } }
  });
};

// GET /api/courses
app.get('/api/courses', async (req, res) => {
  try {
    const facultyId = req.query.facultyId;
    if (!facultyId) return res.status(400).json({ success: false, error: 'facultyId is required' });

    const supabaseClient = getAuthClient(req);
    const { data, error } = await supabaseClient
      .from('courses')
      .select('*')
      .eq('created_by', facultyId)
      .order('created_at', { ascending: false });

    if (error) throw error;
    res.json({ success: true, courses: data || [] });
  } catch (error) {
    console.error('Error fetching courses:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

// POST /api/courses
app.post('/api/courses', async (req, res) => {
  try {
    const { title, created_by } = req.body;
    if (!title || !created_by) return res.status(400).json({ success: false, error: 'title and created_by are required' });

    const supabaseClient = getAuthClient(req);
    const { data, error } = await supabaseClient
      .from('courses')
      .insert([{ title, created_by }])
      .select();

    if (error) throw error;
    res.json({ success: true, courses: data });
  } catch (error) {
    console.error('Error creating course:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

// For DELETE /api/courses/:id
app.delete('/api/courses/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const supabaseClient = getAuthClient(req);
    const { error } = await supabaseClient.from('courses').delete().eq('id', id);
    
    if (error) {
      if (error.code === '23503') {
          const { data: projs } = await supabaseClient.from('projects').select('id').eq('course_id', id);
          const pIds = projs?.map(p => p.id) || [];
          if (pIds.length > 0) {
            const { data: teams } = await supabaseClient.from('teams').select('id').in('project_id', pIds);
            const tIds = teams?.map(t => t.id) || [];
            if (tIds.length > 0) await supabaseClient.from('team_members').delete().in('team_id', tIds);
            if (tIds.length > 0) await supabaseClient.from('teams').delete().in('project_id', pIds);
            const { data: subs } = await supabaseClient.from('submissions').select('id').in('project_id', pIds);
            const sIds = subs?.map(s => s.id) || [];
            if (sIds.length > 0) await supabaseClient.from('evaluations').delete().in('submission_id', sIds);
            if (sIds.length > 0) await supabaseClient.from('file_versions').delete().in('submission_id', sIds);
            await supabaseClient.from('submissions').delete().in('project_id', pIds);
            await supabaseClient.from('projects').delete().eq('course_id', id);
          }
          await supabaseClient.from('course_members').delete().eq('course_id', id);
          const { error: retryErr } = await supabaseClient.from('courses').delete().eq('id', id);
          if (retryErr) throw retryErr;
      } else {
        throw error;
      }
    }

    res.json({ success: true });
  } catch (error) {
    console.error('Error deleting course:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

app.listen(port, () => {
  console.log(`Server listening at http://localhost:${port}`);
});
