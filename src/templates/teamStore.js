export const TEAM_DAYS = [
  { key: "1", label: "Ma" },
  { key: "2", label: "Di" },
  { key: "3", label: "Wo" },
  { key: "4", label: "Do" },
  { key: "5", label: "Vr" },
  { key: "6", label: "Za" },
  { key: "0", label: "Zo" },
];

export function createEmptyMember() {
  return {
    id: `member-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    name: "",
    role: "",
    photo: "",
    schedule: {
      1: { active: true, start: "08:30", end: "17:00" },
      2: { active: true, start: "08:30", end: "17:00" },
      3: { active: true, start: "08:30", end: "17:00" },
      4: { active: true, start: "08:30", end: "17:00" },
      5: { active: true, start: "08:30", end: "17:00" },
      6: { active: false, start: "09:00", end: "17:00" },
      0: { active: false, start: "09:00", end: "17:00" },
    },
  };
}

export function loadTeamMembers() {
  try {
    const raw = localStorage.getItem("wachtwijs_team_members");
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveTeamMembers(list) {
  try {
    localStorage.setItem("wachtwijs_team_members", JSON.stringify(list));
  } catch {}
  if (typeof window !== "undefined") {
    window.dispatchEvent(new Event("wachtwijs-team-updated"));
  }
}
