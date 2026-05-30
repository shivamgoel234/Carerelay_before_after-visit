import React, { useEffect, useState } from 'react';
import { FileText, Loader2, Plus, RefreshCw } from 'lucide-react';
import { Button } from '../../components/shared/Button';
import { Modal } from '../../components/shared/Modal';
import { CategoryIcon, PriorityBadge } from '../../components/shared/Badge';
import { createTemplate, getTemplates, type TemplatePackRecord, type TemplateTaskRecord } from '../../lib/api';

const emptyTask: TemplateTaskRecord = {
  title: '',
  category: 'education',
  priority: 'P2',
  dueWindow: 'TBD',
};

export const TemplateLibrary: React.FC = () => {
  const [templates, setTemplates] = useState<TemplatePackRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selected, setSelected] = useState<TemplatePackRecord | null>(null);
  const [creating, setCreating] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    name: '',
    specialty: 'General Medicine',
    description: '',
    tasks: [{ ...emptyTask }],
  });

  const load = async () => {
    try {
      setError(null);
      setLoading(true);
      const data = await getTemplates();
      setTemplates(data.templates);
    } catch (err) {
      console.error('Failed to load templates:', err);
      setError('Template library is temporarily unavailable.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, []);

  const handleCreate = async () => {
    try {
      setSaving(true);
      const payload = {
        ...form,
        tasks: form.tasks.filter((task) => task.title.trim()),
      };
      await createTemplate(payload);
      setCreating(false);
      setForm({ name: '', specialty: 'General Medicine', description: '', tasks: [{ ...emptyTask }] });
      await load();
    } catch (err) {
      console.error('Failed to create template:', err);
      setError('Could not save the custom pack. Run the template migration if this is a new database.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="flex-1 overflow-y-auto p-6 bg-[#F8FAFC]">
      <div className="flex items-start justify-between mb-6">
        <div>
          <h1 className="text-[24px] font-bold text-[#0F1D3C] mb-1">Template Library</h1>
          <p className="text-[14px] text-[#64748B]">Backend-backed care plan packs for common conditions</p>
        </div>
        <div className="flex gap-2">
          <Button variant="secondary" size="sm" icon={<RefreshCw size={14} />} onClick={load} loading={loading}>
            Refresh
          </Button>
          <Button size="sm" icon={<Plus size={14} />} onClick={() => setCreating(true)}>
            Custom Pack
          </Button>
        </div>
      </div>

      {error && (
        <div className="mb-4 rounded-[10px] border border-[#FECACA] bg-[#FEF2F2] px-4 py-3 text-[13px] text-[#991B1B]">
          {error}
        </div>
      )}

      {loading ? (
        <div className="flex h-56 items-center justify-center">
          <Loader2 className="animate-spin text-[#1B4FD8]" size={28} />
        </div>
      ) : (
        <div className="grid grid-cols-1 xl:grid-cols-3 lg:grid-cols-2 gap-4">
          {templates.map((template) => (
            <button
              key={template.id}
              onClick={() => setSelected(template)}
              className="bg-white border border-[#E2E8F0] rounded-[12px] p-5 shadow-sm hover:border-[#1B4FD8] hover:shadow-md text-left transition-all"
            >
              <div className="w-10 h-10 rounded-[10px] bg-[#EFF6FF] flex items-center justify-center mb-4">
                <FileText size={18} className="text-[#1B4FD8]" />
              </div>
              <p className="text-[16px] font-semibold text-[#0F1D3C] mb-1">{template.name}</p>
              <p className="text-[13px] text-[#64748B] min-h-[38px]">{template.description || 'Reusable care plan pack'}</p>
              <div className="flex items-center gap-2 mt-4">
                <span className="text-[11px] font-medium text-[#1B4FD8] bg-[#EFF6FF] px-2 py-0.5 rounded-full">{template.specialty}</span>
                <span className="text-[12px] text-[#64748B]">{template.taskCount} tasks</span>
              </div>
            </button>
          ))}
        </div>
      )}

      <Modal isOpen={!!selected} onClose={() => setSelected(null)} title={selected?.name ?? 'Template'} width="720px">
        {selected && (
          <div className="p-6 pt-2">
            <p className="text-[13px] text-[#64748B] mb-4">{selected.description}</p>
            <div className="space-y-2 max-h-[420px] overflow-y-auto pr-1">
              {selected.tasks.map((task) => (
                <div key={`${selected.id}-${task.title}`} className="flex items-center gap-3 border border-[#E2E8F0] rounded-[10px] p-3">
                  <CategoryIcon category={task.category} size={34} />
                  <div className="flex-1 min-w-0">
                    <p className="text-[14px] font-semibold text-[#0F1D3C]">{task.title}</p>
                    <p className="text-[12px] text-[#64748B]">Due: {task.dueWindow}</p>
                  </div>
                  <PriorityBadge priority={task.priority} />
                </div>
              ))}
            </div>
          </div>
        )}
      </Modal>

      <Modal isOpen={creating} onClose={() => setCreating(false)} title="Create Custom Pack" width="680px">
        <div className="p-6 pt-2 space-y-4">
          <input
            value={form.name}
            onChange={(event) => setForm((prev) => ({ ...prev, name: event.target.value }))}
            placeholder="Pack name"
            className="w-full border border-[#E2E8F0] rounded-[10px] p-3 text-[14px] outline-none focus:border-[#1B4FD8]"
          />
          <input
            value={form.specialty}
            onChange={(event) => setForm((prev) => ({ ...prev, specialty: event.target.value }))}
            placeholder="Specialty"
            className="w-full border border-[#E2E8F0] rounded-[10px] p-3 text-[14px] outline-none focus:border-[#1B4FD8]"
          />
          <textarea
            value={form.description}
            onChange={(event) => setForm((prev) => ({ ...prev, description: event.target.value }))}
            placeholder="Description"
            rows={2}
            className="w-full border border-[#E2E8F0] rounded-[10px] p-3 text-[14px] outline-none resize-none focus:border-[#1B4FD8]"
          />
          <div className="space-y-2">
            {form.tasks.map((task, index) => (
              <input
                key={index}
                value={task.title}
                onChange={(event) => {
                  const tasks = [...form.tasks];
                  tasks[index] = { ...tasks[index], title: event.target.value };
                  setForm((prev) => ({ ...prev, tasks }));
                }}
                placeholder={`Task ${index + 1}`}
                className="w-full border border-[#E2E8F0] rounded-[10px] p-3 text-[14px] outline-none focus:border-[#1B4FD8]"
              />
            ))}
          </div>
          <div className="flex items-center justify-between pt-2">
            <Button variant="ghost" onClick={() => setForm((prev) => ({ ...prev, tasks: [...prev.tasks, { ...emptyTask }] }))}>
              Add another task
            </Button>
            <Button loading={saving} disabled={!form.name.trim()} onClick={handleCreate}>
              Save Pack
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
};
