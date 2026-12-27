// In-memory sample conversations. The donor dashboard UI does not own this data.
const recentHoursAgo = (hours) => new Date(Date.now() - hours * 60 * 60 * 1000).toISOString();
window.BLOODLINK_CHAT_DEMO_DATA = {
  currentUser: { id: 'donor-current', name: 'Hon Vinea', role: 'Donor', bloodGroup: 'O+', area: 'Phnom Penh', initials: 'HV', color: 'plum' },
  conversations: [
    {
      id: 'conversation-dara',
      participant: { id: 'donor-dara', email: 'dara.sok@example.com', name: 'Dara Sok', role: 'Donor', bloodGroup: 'A+', area: 'Tuol Kouk, Phnom Penh', initials: 'DS', color: 'rose', online: true },
      unreadCount: 2,
      messages: [
        { id: 'dara-1', senderId: 'donor-dara', body: 'Hi Vinea, I saw your profile in the donor community.', createdAt: recentHoursAgo(3) },
        { id: 'dara-2', senderId: 'donor-current', body: 'Hello Dara! Happy to connect.', createdAt: recentHoursAgo(2.7) },
        { id: 'dara-3', senderId: 'donor-dara', body: 'Do you usually donate at a hospital in Phnom Penh?', createdAt: recentHoursAgo(2.4) }
      ]
    },
    {
      id: 'conversation-lina',
      participant: { id: 'requester-lina', email: 'lina.chea@example.com', name: 'Lina Chea', role: 'Requester', bloodGroup: 'B-', area: 'Chamkar Mon, Phnom Penh', initials: 'LC', color: 'blue', online: false },
      unreadCount: 0,
      messages: [
        { id: 'lina-1', senderId: 'requester-lina', body: 'Thank you for offering to help. I will share the hospital details here.', createdAt: recentHoursAgo(27) },
        { id: 'lina-2', senderId: 'donor-current', body: 'Of course. Please send the details when you have them.', createdAt: recentHoursAgo(26.9) }
      ]
    },
    {
      id: 'conversation-makara',
      participant: { id: 'donor-makara', email: 'makara.vann@example.com', name: 'Makara Vann', role: 'Donor', bloodGroup: 'AB+', area: 'Siem Reap', initials: 'MV', color: 'amber', online: false },
      unreadCount: 0,
      messages: [{ id: 'makara-1', senderId: 'donor-makara', body: 'The community drive is scheduled for Saturday morning.', createdAt: recentHoursAgo(54) }]
    },
    {
      id: 'conversation-chan',
      participant: { id: 'donor-chan', email: 'chan.rotha@example.com', name: 'Chan Rotha', role: 'Donor', bloodGroup: 'O-', area: 'Battambang', initials: 'CR', color: 'teal', online: true },
      unreadCount: 0,
      messages: []
    }
  ]
};
