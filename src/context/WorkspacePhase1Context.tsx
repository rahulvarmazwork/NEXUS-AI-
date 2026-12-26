import React, { createContext, useContext, useEffect, useState } from 'react';
import {
  DEFAULT_SAMPLE_COMPANY_PROFILE,
  INITIAL_SAMPLE_CHATS,
  INITIAL_SAMPLE_FILES,
  INITIAL_SAMPLE_PROJECTS,
  SAMPLE_TENDERS,
  type SampleChatRecord,
  type SampleCompanyProfile,
  type SampleLibraryFile,
  type SampleProject,
  type SampleTender,
  type WorkspaceMode,
} from '../data/phase1SampleData';

const STORE_KEY = 'nexus_phase1_sample_state_v1';

interface StoredState {
  mode: WorkspaceMode;
  savedTenderIds: string[];
  projects: SampleProject[];
  files: SampleLibraryFile[];
  chats: SampleChatRecord[];
  companyProfile: SampleCompanyProfile;
}

function loadInitialState(): StoredState {
  const fallback: StoredState = {
    mode: 'chat',
    savedTenderIds: ['smp-mh-health-01', 'smp-tn-rail-04'],
    projects: INITIAL_SAMPLE_PROJECTS,
    files: INITIAL_SAMPLE_FILES,
    chats: INITIAL_SAMPLE_CHATS,
    companyProfile: DEFAULT_SAMPLE_COMPANY_PROFILE,
  };
  try {
    const raw = window.localStorage.getItem(STORE_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<StoredState>;
    return {
      mode: parsed.mode || fallback.mode,
      savedTenderIds: Array.isArray(parsed.savedTenderIds) ? parsed.savedTenderIds : fallback.savedTenderIds,
      projects: Array.isArray(parsed.projects) ? parsed.projects : fallback.projects,
      files: Array.isArray(parsed.files) ? parsed.files : fallback.files,
      chats: Array.isArray(parsed.chats) ? parsed.chats : fallback.chats,
      companyProfile: parsed.companyProfile
        ? { ...DEFAULT_SAMPLE_COMPANY_PROFILE, ...parsed.companyProfile }
        : fallback.companyProfile,
    };
  } catch {
    return fallback;
  }
}

interface WorkspacePhase1ContextValue {
  mode: WorkspaceMode;
  setMode: (mode: WorkspaceMode) => void;
  contextPanelOpen: boolean;
  setContextPanelOpen: (open: boolean) => void;
  commandOpen: boolean;
  setCommandOpen: (open: boolean) => void;
  tenders: SampleTender[];
  savedTenderIds: string[];
  toggleSaveTender: (id: string) => void;
  projects: SampleProject[];
  addProject: (name: string, description: string) => void;
  toggleProjectChecklistItem: (projectId: string, itemId: string) => void;
  addProjectChecklistItem: (projectId: string, label: string) => void;
  files: SampleLibraryFile[];
  deleteFile: (id: string) => void;
  addSampleUpload: (file: SampleLibraryFile) => void;
  chats: SampleChatRecord[];
  renameChat: (id: string, title: string) => void;
  togglePinChat: (id: string) => void;
  deleteChat: (id: string) => void;
  companyProfile: SampleCompanyProfile;
  updateCompanyProfile: (next: SampleCompanyProfile) => void;
  resetSampleData: () => void;
}

const WorkspacePhase1Context = createContext<WorkspacePhase1ContextValue | null>(null);

export function WorkspacePhase1Provider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<StoredState>(loadInitialState);
  const [contextPanelOpen, setContextPanelOpen] = useState<boolean>(false);
  const [commandOpen, setCommandOpen] = useState<boolean>(false);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORE_KEY, JSON.stringify(state));
    } catch {
      /* ignore storage errors */
    }
  }, [state]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCommandOpen((v) => !v);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const value: WorkspacePhase1ContextValue = {
    mode: state.mode,
    setMode: (mode) => setState((prev) => ({ ...prev, mode })),
    contextPanelOpen,
    setContextPanelOpen,
    commandOpen,
    setCommandOpen,
    tenders: SAMPLE_TENDERS,
    savedTenderIds: state.savedTenderIds,
    toggleSaveTender: (id) =>
      setState((prev) => ({
        ...prev,
        savedTenderIds: prev.savedTenderIds.includes(id)
          ? prev.savedTenderIds.filter((x) => x !== id)
          : [...prev.savedTenderIds, id],
      })),
    projects: state.projects,
    addProject: (name, description) =>
      setState((prev) => ({
        ...prev,
        projects: [
          {
            id: `prj-${Date.now()}`,
            isSample: true,
            name: name.trim(),
            description: description.trim() || 'Custom workspace project',
            tenderIds: [],
            chatIds: [],
            fileIds: [],
            checklist: [{ id: `chk-${Date.now()}`, label: 'Review target tender scope', done: false }],
            updatedAt: 'Just now',
          },
          ...prev.projects,
        ],
      })),
    toggleProjectChecklistItem: (projectId, itemId) =>
      setState((prev) => ({
        ...prev,
        projects: prev.projects.map((p) =>
          p.id !== projectId
            ? p
            : {
                ...p,
                updatedAt: 'Just now',
                checklist: p.checklist.map((c) => (c.id === itemId ? { ...c, done: !c.done } : c)),
              }
        ),
      })),
    addProjectChecklistItem: (projectId, label) =>
      setState((prev) => ({
        ...prev,
        projects: prev.projects.map((p) =>
          p.id !== projectId
            ? p
            : {
                ...p,
                updatedAt: 'Just now',
                checklist: [...p.checklist, { id: `chk-${Date.now()}`, label: label.trim(), done: false }],
              }
        ),
      })),
    files: state.files,
    deleteFile: (id) =>
      setState((prev) => ({
        ...prev,
        files: prev.files.filter((f) => f.id !== id),
      })),
    addSampleUpload: (file) =>
      setState((prev) => ({
        ...prev,
        files: [file, ...prev.files],
      })),
    chats: state.chats,
    renameChat: (id, title) =>
      setState((prev) => ({
        ...prev,
        chats: prev.chats.map((c) => (c.id === id ? { ...c, title: title.trim() || c.title, updatedAt: 'Just now' } : c)),
      })),
    togglePinChat: (id) =>
      setState((prev) => ({
        ...prev,
        chats: prev.chats.map((c) => (c.id === id ? { ...c, pinned: !c.pinned } : c)),
      })),
    deleteChat: (id) =>
      setState((prev) => ({
        ...prev,
        chats: prev.chats.filter((c) => c.id !== id),
      })),
    companyProfile: state.companyProfile,
    updateCompanyProfile: (companyProfile) => setState((prev) => ({ ...prev, companyProfile })),
    resetSampleData: () => {
      setState({
        mode: 'chat',
        savedTenderIds: ['smp-mh-health-01', 'smp-tn-rail-04'],
        projects: INITIAL_SAMPLE_PROJECTS,
        files: INITIAL_SAMPLE_FILES,
        chats: INITIAL_SAMPLE_CHATS,
        companyProfile: DEFAULT_SAMPLE_COMPANY_PROFILE,
      });
    },
  };

  return <WorkspacePhase1Context.Provider value={value}>{children}</WorkspacePhase1Context.Provider>;
}

export function useWorkspacePhase1() {
  const ctx = useContext(WorkspacePhase1Context);
  if (!ctx) throw new Error('useWorkspacePhase1 must be used within WorkspacePhase1Provider');
  return ctx;
}
