import { createTicket, updateTicket, applyUpdate } from '../shared/tickets.js';
const KEY = 'fixlog-demo-v1';
export function demoApi(storage) {
  let memory;
  function read() {
    try { const stored = JSON.parse(storage.getItem(KEY)); if (Array.isArray(stored)) return stored; } catch { /* offline fallback */ }
    if (memory) return memory;
    memory = [
      ['Projector not detecting HDMI', 'Block C · Room 204', 'IT & network', 'High', 'In progress', 'AV support'],
      ['Water leaking near wash basin', 'Engineering block · Floor 1', 'Plumbing', 'Urgent', 'Open', ''],
      ['Loose socket at lab bench 6', 'Electronics lab', 'Electrical', 'High', 'Open', ''],
      ['Broken chair in seminar hall', 'Main building · Seminar hall', 'Furniture', 'Normal', 'Open', ''],
      ['Wi-Fi disconnects intermittently', 'Library · Reading room', 'IT & network', 'Normal', 'In progress', 'Network team'],
      ['Corridor light replaced', 'Block A · Floor 2', 'Electrical', 'Low', 'Resolved', 'Electrical team'],
    ].map(([title, location, category, priority, status, assignee], index) => {
      const now = new Date(Date.now() - (index + 1) * 3600000);
      const ticket = { ...createTicket({ title, location, reporter: 'Sample reporter', category, priority, description: ['HDMI input stays blank with two tested cables. Check the projector input and cable.', 'Water collects on the floor under the basin. Please inspect the supply connection.', 'Socket moves when a plug is inserted. Bench is temporarily out of use.', 'One seat has a loose backrest and needs tightening.', 'Connection drops during study sessions. Check access point coverage.', 'The light is working after replacement.'][index] }, now), id: `sample-${index}` };
      return status === 'Open' ? ticket : applyUpdate(ticket, updateTicket(ticket, { status, assignee, priority, note: status === 'Resolved' ? 'Replaced the failed lamp and tested it.' : 'Assigned for inspection.' }, now));
    });
    save(memory); return memory;
  }
  function save(tickets) { memory = tickets; try { storage.setItem(KEY, JSON.stringify(tickets)); } catch { /* memory persists within a session */ } }
  return {
    async list() { return [...read()].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)); },
    async create(body) { const ticket = { ...createTicket(body), id: crypto.randomUUID() }; save([ticket, ...read()]); return ticket; },
    async update(id, body) {
      const tickets = read(); const current = tickets.find(ticket => ticket.id === id);
      if (!current || current.version !== body.version) throw new Error('This request changed. Refresh it before saving.');
      const updated = applyUpdate(current, updateTicket(current, body));
      save(tickets.map(ticket => ticket.id === id ? updated : ticket)); return updated;
    },
  };
}
