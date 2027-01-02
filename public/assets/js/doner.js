(() => {
  'use strict';

  const SESSION_KEY = 'bloodlink_session';
  const LOGIN_URL = '../pages/log%20in%20.html';

  const defaults = {
    name: '',
    email: '',
    phone: '',
    bloodGroup: '',
    province: '',
    district: '',
    address: '',
    available: true,
    isSearchable: true,
    donations: 0,
    livesHelped: 0,
    photo: ''
  };

  const $ = (id) => document.getElementById(id);

  function getSession() {
    const raw =
      localStorage.getItem(SESSION_KEY) ||
      sessionStorage.getItem(SESSION_KEY);

    if (!raw) return null;

    try {
      return JSON.parse(raw);
    } catch {
      return null;
    }
  }

  const session = getSession();

  if (!session?.token || session?.user?.role !== 'donor') {
    localStorage.removeItem(SESSION_KEY);
    sessionStorage.removeItem(SESSION_KEY);
    window.location.replace(LOGIN_URL);
    return;
  }

  let donor = { ...defaults };
  const requests = [];
  async function apiRequest(url, options = {}) {
    const headers = new Headers(options.headers || {});

    headers.set('Authorization', `Bearer ${session.token}`);

    const response = await fetch(url, {
      ...options,
      headers
    });

    let result = {};

    try {
      result = await response.json();
    } catch {
      result = {};
    }

    if (response.status === 401) {
      localStorage.removeItem(SESSION_KEY);
      sessionStorage.removeItem(SESSION_KEY);
      window.location.replace(LOGIN_URL);
      throw new Error('Your session has expired. Please sign in again.');
    }

    if (!response.ok) {
      throw new Error(result.message || 'The request failed.');
    }

    return result;
  }

  // REAL BACKEND ADAPTER FOR DONOR MESSENGER
  window.BLOODLINK_CHAT_BACKEND = {
    async loadCurrentUser() {
      const user = session.user;

      return {
        id: user.id,
        name: user.full_name || user.name || 'Donor',
        email: user.email || '',
        role: 'Donor'
      };
    },

    async loadConversations() {
      const result = await apiRequest('/api/contact-requests/received');

      const accepted = (result.contact_requests || [])
        .filter((item) => item.status === 'accepted');

      return Promise.all(accepted.map(async (item) => {
        const messagesResult = await apiRequest(
          `/api/contact-requests/${item.contact_request_id}/messages`
        );

        const messages = (messagesResult.messages || []).map((message) => ({
          id: message.id,
          senderId: message.sender_id,
          body: message.message_text,
          createdAt: message.created_at,
          receiverId: message.receiver_id,
          isRead: message.is_read
        }));

        const name = item.requester_name || 'Requester';

        return {
          id: item.contact_request_id,
          participant: {
            id: item.requester_user_id,
            name,
            email: item.requester_email || '',
            role: 'Requester',
            bloodGroup: item.requester_blood_group || '',
            area: [item.requester_district, item.requester_province]
              .filter(Boolean).join(', '),
            initials: name.split(/\s+/)
              .slice(0, 2)
              .map((part) => part[0])
              .join('')
              .toUpperCase(),
            color: 'blue',
            online: false
          },
          lastMessage: messages.at(-1) || null,
          unreadCount: messages.filter((message) =>
            String(message.receiverId) === String(session.user.id) &&
            !message.isRead
          ).length
        };
      }));
    },

    async loadMessages(id) {
      const result = await apiRequest(
        `/api/contact-requests/${id}/messages`
      );

      await apiRequest(
        `/api/contact-requests/${id}/messages/read`,
        { method: 'PATCH' }
      );

      return (result.messages || []).map((message) => ({
        id: message.id,
        senderId: message.sender_id,
        body: message.message_text,
        createdAt: message.created_at
      }));
    },

    async sendMessage(id, body) {
      const result = await apiRequest(
        `/api/contact-requests/${id}/messages`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json'
          },
          body: JSON.stringify({
            message_text: body
          })
        }
      );

      const message = result.sent_message;

      return {
        id: message.id,
        senderId: message.sender_id,
        body: message.message_text,
        createdAt: message.created_at
      };
    },

    subscribeToMessages() {
      return () => { };
    }
  };

  function setMessage(message, error = false) {
    const node = $('profileMessage');
    if (!node) return;
    node.textContent = message;
    node.className = `mt-3 text-sm ${error ? 'text-rose-700' : 'text-emerald-700'}`;
  }

  function setPhotoMessage(message, error = false) {
    const node = $('photoMessage');
    if (!node) return;
    node.textContent = message;
    node.className = `mt-2 text-xs ${error ? 'text-rose-700' : 'text-slate-500'}`;
  }

  function renderPhoto() {
    const hasPhoto = Boolean(donor.photo);
    const headerPhoto = $('headerPhoto');
    const summaryPhoto = $('summaryPhoto');
    const summaryFallback = $('summaryPhotoFallback');
    const preview = $('profilePhotoPreview');
    const removeButton = $('removePhotoButton');
    [headerPhoto, summaryPhoto, preview].forEach((image) => {
      if (!image) return;
      image.hidden = !hasPhoto;
      if (hasPhoto) image.src = donor.photo;
      else image.removeAttribute('src');
    });
    if (summaryFallback) summaryFallback.hidden = hasPhoto;
    if ($('headerInitial')) $('headerInitial').hidden = hasPhoto;
    if ($('profileInitial')) {
      $('profileInitial').hidden = hasPhoto;
      $('profileInitial').textContent = (donor.name.trim().charAt(0) || 'D').toUpperCase();
    }
    if (removeButton) removeButton.hidden = !hasPhoto;
    if (hasPhoto) setPhotoMessage('Photo saved on this device.');
  }

  function renderAvailability() {
    const status = donor.available ? 'Available' : 'Unavailable';
    $('availabilityToggle').checked = donor.available;
    $('availabilityLabel').textContent = status;
    const card = $('statusCard');
    card.textContent = status;
    card.className = donor.available
      ? 'text-xl font-bold mt-4 text-green-600'
      : 'text-xl font-bold mt-4 text-slate-500';
  }

  function populateDistricts(selectedDistrict = '') {
    const province = $('provinceInput').value;
    const districtSelect = $('districtInput');
    districtSelect.replaceChildren(new Option(province ? 'Choose a district or khan' : 'Choose a province first', ''));
    const districtNames = window.BLOODLINK_DISTRICTS?.[province]?.split('|') || [];
    districtNames.forEach((name) => districtSelect.add(new Option(name, name)));
    if (selectedDistrict && !districtNames.includes(selectedDistrict)) {
      districtSelect.add(new Option(`${selectedDistrict} (saved)`, selectedDistrict));
    }
    districtSelect.disabled = !province;
    districtSelect.value = selectedDistrict;
  }

  function populateProvinces(selectedProvince = '', selectedDistrict = '') {
    const provinceSelect = $('provinceInput');
    provinceSelect.replaceChildren(new Option('Choose a province or city', ''));
    Object.keys(window.BLOODLINK_DISTRICTS || {}).forEach((province) => {
      provinceSelect.add(new Option(province, province));
    });
    if (selectedProvince && !Object.hasOwn(window.BLOODLINK_DISTRICTS || {}, selectedProvince)) {
      provinceSelect.add(new Option(`${selectedProvince} (saved)`, selectedProvince));
    }
    provinceSelect.value = selectedProvince;
    populateDistricts(selectedDistrict);
  }

  function updateLocationSummary() {
    const location = [$('districtInput').value, $('provinceInput').value].filter(Boolean).join(', ');
    $('summaryLocation').textContent = location || 'Location not set';
  }
  async function loadDonorProfile() {
    try {
      setMessage('Loading your profile...');

      const result = await apiRequest('/api/auth/profile');
      const user = result.user;
      const profile = user?.profile;

      if (!user || !profile) {
        throw new Error('Donor profile information was not returned.');
      }

      donor = {
        ...donor,
        name: user.full_name || '',
        email: user.email || '',
        phone: profile.phone || '',
        bloodGroup: profile.blood_group || '',
        province: profile.province || '',
        district: profile.district || '',
        available: profile.availability ?? true,
        isSearchable: profile.is_searchable ?? true,
        photo: user.profile_photo_url || ''
      };

      renderDonor();
      setMessage('Your profile was loaded successfully.');
    } catch (error) {
      console.error('Load donor profile error:', error);
      setMessage(error.message || 'Could not load your profile.', true);
    }
  }

  function renderDonor() {
    $('welcomeName').textContent = donor.name.split(/\s+/)[0] || 'Donor';
    $('headerName').textContent = donor.name;
    $('summaryName').textContent = donor.name;
    $('summaryEmail').textContent = donor.email;
    $('summaryLocation').textContent = [donor.district, donor.province].filter(Boolean).join(', ') || 'Location not set';
    $('summaryBlood').textContent = donor.bloodGroup;
    $('headerInitial').textContent = (donor.name.trim().charAt(0) || 'D').toUpperCase();
    $('profileInitial').textContent = (donor.name.trim().charAt(0) || 'D').toUpperCase();
    $('totalDonations').textContent = String(Number(donor.donations) || 0);
    $('livesHelped').textContent = String(Number(donor.livesHelped) || 0);
    $('nameInput').value = donor.name;
    $('emailInput').value = donor.email;
    $('phoneInput').value = donor.phone;
    $('bloodInput').value = donor.bloodGroup;
    populateProvinces(donor.province, donor.district);
    $('addressInput').value = donor.address;
    renderAvailability();
    renderPhoto();
  }

  function renderRequests() {
    const list = $('requestList');
    list.replaceChildren();
    $('totalRequests').textContent = String(requests.length);
    $('requestCountLabel').textContent = `${requests.length} ${requests.length === 1 ? 'request' : 'requests'}`;
    if (!requests.length) {
      const row = document.createElement('tr');
      const cell = document.createElement('td');
      cell.colSpan = 6;
      cell.className = 'py-8 text-center text-slate-500';
      cell.textContent = 'No blood requests are available yet.';
      row.appendChild(cell);
      list.appendChild(row);
      return;
    }
    requests.forEach((request) => {
      const row = document.createElement('tr');
      row.className = 'border-b last:border-0';
      [request.name, request.blood, request.location, request.urgency, request.status].forEach((value, index) => {
        const cell = document.createElement('td');
        cell.className = index === 0 ? 'py-4 font-semibold' : 'py-4';
        cell.textContent = value || 'Not provided';
        row.appendChild(cell);
      });
      const action = document.createElement('td');
      action.className = 'py-4';
      action.textContent = 'Contact requester';
      row.appendChild(action);
      list.appendChild(row);
    });
  }

  async function compressPhoto(file) {
    const bitmap = await createImageBitmap(file);
    const maxSide = 960;
    const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(bitmap.width * scale));
    canvas.height = Math.max(1, Math.round(bitmap.height * scale));
    const context = canvas.getContext('2d');
    if (!context) {
      bitmap.close?.();
      throw new Error('This browser cannot prepare the selected image.');
    }
    context.fillStyle = '#ffffff';
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    bitmap.close?.();
    const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.84));
    if (!blob) throw new Error('Could not process this image. Please choose another file.');
    return await new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result);
      reader.onerror = () => reject(new Error('Could not read this image.'));
      reader.readAsDataURL(blob);
    });
  }

  // Messenger UI delegates demo data and future backend behavior to ChatApi.
  const messenger = { conversations: [], activeId: null, user: null, messages: [], unsubscribe: null, filter: 'all' };
  const byId = (value) => String(value ?? '');
  const participantFor = (conversation) => conversation?.participant || {};
  const participantName = (conversation) => participantFor(conversation).name || 'BLOODLINK member';
  const messengerStatus = (message, error = false) => {
    const status = $('messengerStatus');
    status.textContent = message;
    status.className = `text-xs ${error ? 'text-rose-700' : 'text-slate-500'}`;
  };
  const messageTime = (value) => {
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? '' : new Intl.DateTimeFormat(undefined, { hour: 'numeric', minute: '2-digit' }).format(date);
  };

  function renderConversations() {
    const list = $('conversationList');
    $('deleteAllConversationsButton').hidden = messenger.conversations.length === 0;
    const query = $('conversationSearch').value.trim().toLowerCase();
    const items = messenger.conversations.filter((conversation) => {
      const participant = participantFor(conversation);
      const matchesQuery = `${participant.name || ''} ${participant.email || ''}`.toLowerCase().includes(query);
      return matchesQuery && (messenger.filter === 'all' || Number(conversation.unreadCount) > 0);
    });
    list.replaceChildren();
    if (!items.length) {
      const empty = document.createElement('p');
      empty.className = 'rounded-xl bg-slate-50 p-4 text-xs leading-5 text-slate-500';
      empty.textContent = messenger.conversations.length
        ? 'No conversations match this search.'
        : 'No conversations yet. Accepted contact requests will appear here.';
      list.appendChild(empty);
      return;
    }
    items.forEach((conversation) => {
      const participant = participantFor(conversation);
      const button = document.createElement('button');
      button.type = 'button';
      button.className = `w-full rounded-xl p-3 text-left transition hover:bg-slate-50 ${byId(conversation.id) === byId(messenger.activeId) ? 'bg-rose-50 ring-1 ring-rose-100' : ''}`;
      button.setAttribute('aria-current', String(byId(conversation.id) === byId(messenger.activeId)));
      const row = document.createElement('span');
      row.className = 'flex min-w-0 items-center gap-3';
      const avatar = document.createElement('span');
      avatar.className = 'relative flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-full bg-rose-100 font-bold text-rose-700';
      if (participant.photoUrl) {
        const photo = document.createElement('img');
        photo.src = participant.photoUrl;
        photo.alt = '';
        photo.className = 'h-full w-full object-cover';
        avatar.appendChild(photo);
      } else avatar.textContent = participant.initials || participantName(conversation).trim().charAt(0).toUpperCase();
      const dot = document.createElement('span');
      dot.className = `absolute bottom-0 right-0 h-3 w-3 rounded-full border-2 border-white ${participant.online ? 'bg-emerald-500' : 'bg-slate-300'}`;
      avatar.appendChild(dot);
      const detail = document.createElement('span');
      detail.className = 'min-w-0 flex-1';
      const title = document.createElement('span');
      title.className = 'block truncate text-sm font-bold text-slate-800';
      title.textContent = participantName(conversation);
      const preview = document.createElement('span');
      preview.className = 'mt-1 block truncate text-xs text-slate-500';
      preview.textContent = conversation.lastMessage?.body || 'Open conversation';
      detail.append(title, preview);
      row.append(avatar, detail);
      const unread = Number(conversation.unreadCount) || 0;
      if (unread) {
        const badge = document.createElement('span');
        badge.className = 'ml-2 flex h-5 min-w-5 items-center justify-center rounded-full bg-rose-600 px-1 text-[10px] font-bold text-white';
        badge.textContent = String(unread);
        row.appendChild(badge);
      }
      button.appendChild(row);
      button.addEventListener('click', () => openConversation(conversation.id));
      list.appendChild(button);
    });
  }

  function renderMessengerMessages() {
    const list = $('chatMessages');
    list.replaceChildren();
    if (!messenger.messages.length) {
      const empty = document.createElement('p');
      empty.className = 'm-auto max-w-sm text-center text-sm leading-6 text-slate-500';
      empty.textContent = 'No messages yet. Say hello to start the conversation.';
      list.appendChild(empty);
      return;
    }
    messenger.messages.forEach((message) => {
      const mine = byId(message.senderId) === byId(messenger.user?.id);
      const bubble = document.createElement('div');
      bubble.className = `chat-bubble ${mine ? 'mine' : 'theirs'}`;
      bubble.textContent = message.body || '';
      const time = messageTime(message.createdAt);
      if (time) {
        const stamp = document.createElement('span');
        stamp.className = 'chat-time';
        stamp.textContent = time;
        bubble.appendChild(stamp);
      }
      list.appendChild(bubble);
    });
    list.scrollTop = list.scrollHeight;
  }

  async function openConversation(id) {
    if (messenger.unsubscribe) messenger.unsubscribe();
    messenger.activeId = id;
    const conversation = messenger.conversations.find((item) => byId(item.id) === byId(id));
    if (!conversation) return;
    const participant = participantFor(conversation);
    $('chatEmpty').hidden = true;
    $('chatEmpty').classList.add('hidden');
    $('activeConversation').classList.remove('hidden');
    $('activeConversation').classList.add('flex');
    document.querySelector('.messenger-layout').classList.add('mobile-chat-open');
    $('chatParticipantName').textContent = participantName(conversation);
    $('chatParticipantMeta').textContent = [participant.role || 'Donor', participant.bloodGroup].filter(Boolean).join(' · ');
    const avatar = $('chatAvatar');
    avatar.replaceChildren();
    if (participant.photoUrl) {
      const image = document.createElement('img');
      image.src = participant.photoUrl;
      image.alt = '';
      image.className = 'h-full w-full object-cover';
      avatar.appendChild(image);
    } else avatar.textContent = participant.initials || participantName(conversation).trim().charAt(0).toUpperCase();
    $('chatFeedback').textContent = 'Loading messages…';
    $('chatMessages').setAttribute('aria-busy', 'true');
    $('chatMessages').replaceChildren();
    try {
      messenger.messages = await window.ChatApi.loadMessages(id);
      if (byId(messenger.activeId) !== byId(id)) return;
      renderMessengerMessages();
      $('chatFeedback').textContent = '';
      renderConversations();
      messenger.unsubscribe = window.ChatApi.subscribeToMessages(id, (message) => {
        if (byId(messenger.activeId) !== byId(id)) return;
        if (messenger.messages.some((item) => byId(item.id) === byId(message.id))) return;
        if (message?.type === 'cleared') messenger.messages = [];
        else if (byId(message.senderId) !== byId(messenger.user?.id) && !messenger.messages.some((item) => byId(item.id) === byId(message.id))) messenger.messages.push(message);
        renderMessengerMessages();
        if (message?.type !== 'cleared') void refreshConversations();
      });
    } catch (error) {
      $('chatFeedback').textContent = error.message;
    } finally {
      $('chatMessages').removeAttribute('aria-busy');
    }
    $('chatMessageInput').focus();
  }

  async function refreshConversations() {
    messenger.conversations = await window.ChatApi.loadConversations();
    renderConversations();
  }

  $('newConversationButton').addEventListener('click', () => {
    $('newConversationForm').classList.remove('hidden');
    $('recipientEmail').focus();
  });
  $('cancelNewConversation').addEventListener('click', () => {
    $('newConversationForm').classList.add('hidden');
    $('newConversationFeedback').textContent = '';
    $('recipientEmail').value = '';
  });
  $('conversationSearch').addEventListener('input', renderConversations);
  $('newConversationForm').addEventListener('submit', async (event) => {
    event.preventDefault();
    if (!event.currentTarget.reportValidity()) return;
    const submit = $('startConversation');
    submit.disabled = true;
    $('newConversationFeedback').textContent = 'Opening demo conversation…';
    try {
      const conversation = await window.ChatApi.createConversation($('recipientEmail').value.trim());
      await refreshConversations();
      $('newConversationForm').classList.add('hidden');
      $('recipientEmail').value = '';
      $('newConversationFeedback').textContent = '';
      await openConversation(conversation.id);
      messengerStatus('Demo conversation created. It is only available in this browser session.');
    } catch (error) {
      $('newConversationFeedback').textContent = error.message;
    } finally {
      submit.disabled = false;
    }
  });
  $('chatForm').addEventListener('submit', async (event) => {
    event.preventDefault();
    const input = $('chatMessageInput');
    const body = input.value.trim();
    if (!body || !messenger.activeId) return;
    const pendingId = `pending-${Date.now()}`;
    messenger.messages.push({ id: pendingId, senderId: messenger.user.id, body, createdAt: new Date().toISOString(), pending: true });
    input.value = '';
    renderMessengerMessages();
    const submit = $('sendMessageButton');
    submit.disabled = true;
    try {
      const saved = await window.ChatApi.sendMessage(messenger.activeId, body);
      messenger.messages = messenger.messages.map((message) => byId(message.id) === pendingId ? saved : message);
      await refreshConversations();
      messengerStatus('Message sent.');
    } catch (error) {
      messenger.messages = messenger.messages.map((message) => byId(message.id) === pendingId ? { ...message, failed: true, pending: false } : message);
      messengerStatus(error.message, true);
    } finally {
      renderMessengerMessages();
      submit.disabled = false;
      input.focus();
    }
  });
  $('clearConversationButton').addEventListener('click', async () => {
    if (!messenger.activeId || !window.confirm('Clear this demo conversation?')) return;
    try {
      await window.ChatApi.clearConversation(messenger.activeId);
      messenger.messages = [];
      renderMessengerMessages();
      await refreshConversations();
    } catch (error) {
      messengerStatus(error.message, true);
    }
  });
  $('deleteAllConversationsButton').addEventListener('click', async () => {
    if (!messenger.conversations.length) return;
    if (!window.confirm('Delete all demo conversations and remove all contacts from this list?')) return;
    try {
      if (messenger.unsubscribe) messenger.unsubscribe();
      await window.ChatApi.deleteAllConversations();
      messenger.unsubscribe = null;
      messenger.conversations = [];
      messenger.messages = [];
      messenger.activeId = null;
      $('activeConversation').classList.add('hidden');
      $('activeConversation').classList.remove('flex');
      $('chatEmpty').hidden = false;
      $('chatEmpty').classList.remove('hidden');
      document.querySelector('.messenger-layout').classList.remove('mobile-chat-open');
      renderConversations();
      messengerStatus('All demo conversations and contacts were deleted for this session.');
    } catch (error) {
      messengerStatus(error.message, true);
    }
  });
  document.querySelectorAll('[data-conversation-filter]').forEach((button) => {
    button.addEventListener('click', () => {
      messenger.filter = button.dataset.conversationFilter;
      document.querySelectorAll('[data-conversation-filter]').forEach((item) => {
        const active = item === button;
        item.classList.toggle('bg-rose-50', active);
        item.classList.toggle('text-rose-700', active);
        item.setAttribute('aria-pressed', String(active));
      });
      renderConversations();
    });
  });
  $('chatMessageInput').addEventListener('keydown', (event) => {
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault();
      $('chatForm').requestSubmit();
    }
  });
  $('backToConversations').addEventListener('click', () => {
    document.querySelector('.messenger-layout').classList.remove('mobile-chat-open');
  });
  async function initializeMessenger() {
    messengerStatus('Loading conversations…');
    $('conversationList').setAttribute('aria-busy', 'true');

    try {
      const [user, conversations] = await Promise.all([
        window.ChatApi.loadCurrentUser(),
        window.ChatApi.loadConversations()
      ]);

      messenger.user = user;
      messenger.conversations = conversations;
      $('messengerStatus').textContent = '';

      renderConversations();

      if (conversations.length) {
        await openConversation(conversations[0].id);
      }
    } catch (error) {
      messengerStatus(`Could not load conversations: ${error.message}`, true);
      $('conversationList').textContent =
        'The chat could not load. Refresh the page to try again.';
    } finally {
      $('conversationList').removeAttribute('aria-busy');
    }
  }


  $('notificationsButton').addEventListener('click', () => scrollToSection('notifications'));
  function scrollToSection(id) {
    $(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
  window.scrollToSection = scrollToSection;
  $('editProfileButton').addEventListener('click', () => scrollToSection('profile'));

  $('availabilityToggle').addEventListener('change', async (event) => {
    const previousAvailability = donor.available;
    donor.available = event.target.checked;

    renderAvailability();
    setMessage('Updating availability...');

    try {
      await apiRequest('/api/donors/availability', {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          availability: donor.available,
          is_searchable: donor.isSearchable
        })
      });

      setMessage('Availability updated successfully.');
    } catch (error) {
      donor.available = previousAvailability;
      renderAvailability();

      console.error('Update availability error:', error);
      setMessage(error.message || 'Could not update availability.', true);
    }
  });

  $('profileForm').addEventListener('submit', async (event) => {
    event.preventDefault();

    if (!event.currentTarget.reportValidity()) return;

    const updatedProfile = {
      full_name: $('nameInput').value.trim(),
      email: $('emailInput').value.trim(),
      phone: $('phoneInput').value.trim(),
      blood_group: $('bloodInput').value,
      province: $('provinceInput').value,
      district: $('districtInput').value
    };

    try {
      setMessage('Saving your profile...');

      await apiRequest('/api/auth/profile', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(updatedProfile)
      });

      await loadDonorProfile();

      setMessage('Profile updated successfully.');
    } catch (error) {
      console.error('Update donor profile error:', error);
      setMessage(error.message || 'Could not update your profile.', true);
    }
  });

  $('profilePhotoInput').addEventListener('change', async (event) => {
    const file = event.currentTarget.files?.[0];
    if (!file) return;

    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      setPhotoMessage('Choose a JPG, PNG, or WebP image.', true);
      event.currentTarget.value = '';
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      setPhotoMessage('Choose an image smaller than 5 MB.', true);
      event.currentTarget.value = '';
      return;
    }

    const input = event.currentTarget;
    const previousPhoto = donor.photo;

    input.disabled = true;
    setPhotoMessage('Preparing your photo...');

    try {
      const compressedPhoto = await compressPhoto(file);

      const blob = await fetch(compressedPhoto).then((response) => response.blob());

      const formData = new FormData();
      formData.append('photo', blob, 'profile.jpg');

      setPhotoMessage('Uploading your photo...');

      const result = await apiRequest('/api/auth/profile/photo', {
        method: 'POST',
        body: formData
      });

      donor.photo = result.profile_photo_url;
      renderPhoto();

      setPhotoMessage('Profile photo uploaded successfully.');
    } catch (error) {
      donor.photo = previousPhoto;
      renderPhoto();

      console.error('Upload profile photo error:', error);
      setPhotoMessage(error.message || 'Could not upload your photo.', true);

      input.value = '';
    } finally {
      input.disabled = false;
    }
  });
  $('districtInput').addEventListener('change', updateLocationSummary);

  // Delete profile photo from the backend.
  $('removePhotoButton').addEventListener('click', async () => {
    if (!donor.photo) return;

    const button = $('removePhotoButton');
    button.disabled = true;

    try {
      setPhotoMessage('Removing your photo...');

      await apiRequest('/api/auth/profile/photo', {
        method: 'DELETE'
      });

      donor.photo = '';
      $('profilePhotoInput').value = '';

      renderPhoto();
      setPhotoMessage('Profile photo removed successfully.');
    } catch (error) {
      console.error('Delete profile photo error:', error);
      setPhotoMessage(error.message || 'Could not remove your photo.', true);
    } finally {
      button.disabled = false;
    }
  });
  document.querySelectorAll('.nav-link').forEach((link) => {
    link.addEventListener('click', () => {
      document.querySelectorAll('.nav-link').forEach((item) => item.classList.remove('active'));
      link.classList.add('active');
      closeSidebar();
    });
  });

  if ('IntersectionObserver' in window) {
    const sections = [...document.querySelectorAll('.section[id]')];
    const observer = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        document.querySelectorAll('.nav-link').forEach((link) => {
          link.classList.toggle('active', link.getAttribute('href') === `#${entry.target.id}`);
        });
      });
    }, { rootMargin: '-20% 0px -68% 0px' });
    sections.forEach((section) => observer.observe(section));
  }

  const sidebar = $('sidebar');
  const overlay = $('overlay');
  const menuButton = $('menuButton');
  function setSidebarOpen(open) {
    sidebar.classList.toggle('-translate-x-full', !open);
    overlay.classList.toggle('hidden', !open);
    menuButton.setAttribute('aria-expanded', String(open));
    menuButton.setAttribute('aria-label', open ? 'Close navigation' : 'Open navigation');
    document.body.classList.toggle('overflow-hidden', open);
  }
  function closeSidebar() { setSidebarOpen(false); }
  menuButton.addEventListener('click', () => setSidebarOpen(menuButton.getAttribute('aria-expanded') !== 'true'));
  overlay.addEventListener('click', closeSidebar);
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && menuButton.getAttribute('aria-expanded') === 'true') {
      closeSidebar();
      menuButton.focus();
    }
  });
  window.addEventListener('resize', () => {
    if (window.matchMedia('(min-width: 768px)').matches) closeSidebar();
  });

  function logout() {
    if (!window.confirm('Are you sure you want to log out?')) return;

    localStorage.removeItem(SESSION_KEY);
    sessionStorage.removeItem(SESSION_KEY);

    window.location.replace('../pages/log%20in%20.html');
  }
  $('logoutButton').addEventListener('click', logout);
  $('settingsLogout').addEventListener('click', logout);

  // ==========================================
  // NOTIFICATIONS - BACKEND INTEGRATION
  // ==========================================

  let notifications = [];

  // Render the unread notification count on the bell.
  function renderNotificationBadge(count) {
    const badge = $('notificationBadge');
    if (!badge) return;

    const unreadCount = Math.max(0, Number(count) || 0);

    badge.textContent = unreadCount > 99 ? '99+' : String(unreadCount);
    badge.classList.toggle('hidden', unreadCount === 0);
    badge.classList.toggle('flex', unreadCount > 0);
    $('notificationsButton').setAttribute(
      'aria-label',
      unreadCount > 0
        ? `${unreadCount} unread notifications`
        : 'Go to notifications'
    );
  }

  // Load and display the unread count.
  async function loadUnreadNotificationCount() {
    const result = await apiRequest(
      '/api/notifications/unread-count'
    );

    renderNotificationBadge(result.unread_count);
  }

  // Display notifications safely using textContent.
  function renderNotifications() {
    const list = $('notificationList');
    if (!list) return;

    list.replaceChildren();

    if (notifications.length === 0) {
      const emptyMessage = document.createElement('p');
      emptyMessage.className = 'text-sm text-slate-400';
      emptyMessage.textContent = 'No notifications available.';
      list.appendChild(emptyMessage);
      return;
    }

    notifications.forEach((notification) => {
      const card = document.createElement('div');

      card.className =
        'flex items-start justify-between gap-4 rounded-xl border p-4 ' +
        (notification.is_read
          ? 'border-slate-200 bg-white'
          : 'border-rose-200 bg-rose-50');

      const contentWrapper = document.createElement('div');
      contentWrapper.className = 'min-w-0 flex-1';

      const message = document.createElement('p');
      message.className = 'text-sm text-slate-700';
      message.textContent = notification.content;

      const metadata = document.createElement('p');
      metadata.className = 'mt-2 text-xs text-slate-400';

      const date = new Date(notification.created_at);

      metadata.textContent =
        `${notification.type.replaceAll('_', ' ')} · ` +
        (Number.isNaN(date.getTime())
          ? 'Date unavailable'
          : date.toLocaleString());

      contentWrapper.append(message, metadata);
      card.appendChild(contentWrapper);

      if (!notification.is_read) {
        const readButton = document.createElement('button');

        readButton.type = 'button';
        readButton.className =
          'shrink-0 text-xs font-semibold text-rose-600 hover:text-rose-800';
        readButton.textContent = 'Mark as read';

        readButton.addEventListener('click', () => {
          markNotificationAsRead(notification.id, readButton);
        });

        card.appendChild(readButton);
      } else {
        const readLabel = document.createElement('span');
        readLabel.className = 'shrink-0 text-xs text-slate-400';
        readLabel.textContent = 'Read';
        card.appendChild(readLabel);
      }

      list.appendChild(card);
    });
  }

  // Retrieve notifications belonging to the logged-in user.
  async function loadNotifications() {
    const list = $('notificationList');

    list.textContent = 'Loading notifications...';
    list.setAttribute('aria-busy', 'true');

    try {
      const result = await apiRequest('/api/notifications');

      if (!Array.isArray(result.notifications)) {
        throw new Error('Invalid notifications response.');
      }

      notifications = result.notifications;
      renderNotifications();

      try {
        await loadUnreadNotificationCount();
      } catch (error) {
        console.error('Unread count error:', error);
      }
    } catch (error) {
      console.error('Load notifications error:', error);

      list.textContent =
        error.message || 'Could not load notifications.';
    } finally {
      list.removeAttribute('aria-busy');
    }
  }

  // Mark one notification as read.
  async function markNotificationAsRead(id, button) {
    button.disabled = true;

    try {
      await apiRequest(`/api/notifications/${encodeURIComponent(id)}/read`, {
        method: 'PATCH'
      });

      notifications = notifications.map((notification) =>
        notification.id === id
          ? { ...notification, is_read: true }
          : notification
      );

      renderNotifications();
      await loadUnreadNotificationCount();
    } catch (error) {
      console.error('Mark notification as read error:', error);
      alert(error.message || 'Could not update notification.');
      button.disabled = false;
    }
  }

  // Mark all notifications as read.
  $('markAllNotificationsRead').addEventListener('click', async () => {
    const button = $('markAllNotificationsRead');

    if (!notifications.some((notification) => !notification.is_read)) {
      return;
    }

    button.disabled = true;
    button.textContent = 'Updating...';

    try {
      await apiRequest('/api/notifications/read-all', {
        method: 'PATCH'
      });

      notifications = notifications.map((notification) => ({
        ...notification,
        is_read: true
      }));

      renderNotifications();
      await loadUnreadNotificationCount();
    } catch (error) {
      console.error('Mark all notifications as read error:', error);
      alert(error.message || 'Could not update notifications.');
    } finally {
      button.disabled = false;
      button.textContent = 'Mark all as read';
    }
  });
  loadDonorProfile();
  renderRequests();
  window.lucide?.createIcons?.();
})();

