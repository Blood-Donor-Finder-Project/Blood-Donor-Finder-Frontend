(() => {
  let currentLanguage = 'en';
  const groups = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'];
  let requests = [];
  const banks = [
    { name: 'Central Blood Center', area: 'Phnom Penh', stock: 'O+, A+, B+', level: 'Example status: available' },
    { name: 'Riverside Blood Bank', area: 'Kandal', stock: 'A−, AB+, O−', level: 'Example status: limited' },
    { name: 'Community Donation Center', area: 'Takeo', stock: 'B+, O+, AB−', level: 'Example status: available' },
  ];
  const campaigns = [
    { icon: 'calendar-days', title: 'Community donation day', detail: 'Sample event · Phnom Penh', text: 'Learn what to expect and register with a local blood service.' },
    { icon: 'heart-handshake', title: 'Campus donor drive', detail: 'Sample event · Kandal', text: 'A demonstration campaign for community donors.' },
    { icon: 'users-round', title: 'Neighborhood blood camp', detail: 'Sample event · Takeo', text: 'Check local provider details before attending.' },
  ];
  const escapeHtml = (value) => String(value).replace(/[&<>"']/g, (char) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  })[char]);

  const groupSelect = document.getElementById('fGroup');
  groups.forEach((group) => {
    const option = document.createElement('option');
    option.value = group;
    option.textContent = group;
    groupSelect.append(option);
  });
  document.getElementById('statGrid').innerHTML = [
    ['8', 'Blood groups in the demo directory'],
    ['3', 'Sample hospital partners'],
    ['3', 'Example community requests'],
    ['24/7', 'Emergency services are always local'],
  ].map(([number, label]) => '<article class="stat-card"><strong>' + number + '</strong><span>' + label + '</span></article>').join('');

  function renderRequests() {
    const selectedGroup = groupSelect.value;
    const query = document.getElementById('fLoc').value.trim().toLowerCase();
    const filtered = requests.filter((request) =>
      (!selectedGroup || request.blood === selectedGroup)
      && (!query || (request.place + ' ' + request.location).toLowerCase().includes(query)));
    document.getElementById('requestGrid').innerHTML = filtered.map((request) => {
      const unitLabel = currentLanguage === 'km' ? 'ឯកតា' : (request.units === 1 ? 'unit' : 'units');
      return '<article class="request-card"><div class="request-card-top"><span class="blood-badge">' + escapeHtml(request.blood)
        + '</span><span class="urgency">' + escapeHtml(localize(request.priority)) + '</span></div><h4>' + escapeHtml(localize(request.place))
        + '</h4><p>' + escapeHtml(localize(request.location)) + ' · ' + escapeHtml(request.units) + ' ' + unitLabel
        + '</p><p>' + escapeHtml(localize('Requested:')) + ' ' + escapeHtml(localize(request.when)) + '</p></article>';
    }).join('');
    document.getElementById('reqEmpty').hidden = filtered.length > 0;
  }
  document.getElementById('findForm').addEventListener('submit', (event) => {
    event.preventDefault();
    renderRequests();
    document.getElementById('requestGrid').scrollIntoView({ behavior: 'smooth', block: 'start' });
  });
  groupSelect.addEventListener('change', renderRequests);
  document.getElementById('fLoc').addEventListener('change', renderRequests);
  renderRequests();

  document.getElementById('stock').innerHTML = banks.map((bank) =>
    '<article class="bank-card"><h3>' + escapeHtml(bank.name) + '</h3><p>' + escapeHtml(bank.area)
    + '</p><div class="bank-stock"><span>' + escapeHtml(bank.stock) + '</span><span class="availability '
    + (bank.level.includes('limited') ? 'low' : '') + '">' + escapeHtml(bank.level) + '</span></div></article>').join('');
  document.getElementById('steps').innerHTML = [
    ['Create an account', 'Choose donor or requester registration.'],
    ['Share your details', 'Keep contact and request information current.'],
    ['Coordinate locally', 'Contact the hospital directly to check availability.'],
    ['Confirm with care teams', 'Verify eligibility, supply, and appointments directly.'],
  ].map(([title, detail]) => '<li><strong>' + escapeHtml(title) + '</strong><span>' + escapeHtml(detail) + '</span></li>').join('');
  document.getElementById('campaignGrid').innerHTML = campaigns.map((campaign) =>
    '<article class="benefit-card"><span class="icon-box"><i data-lucide="' + campaign.icon + '"></i></span><h3>'
    + escapeHtml(campaign.title) + '</h3><p>' + escapeHtml(campaign.detail) + '</p><p>' + escapeHtml(campaign.text)
    + '</p><a class="text-link" href="pages/register.html">Join the community</a></article>').join('');
  function renderEmergencyList() {
    document.getElementById('emergencyList').innerHTML = requests.filter((request) => ['Emergency', 'Urgent'].includes(request.priority)).map((request) =>
      '<div class="emergency-item"><span><strong>' + escapeHtml(request.blood) + ' ' + escapeHtml(localize('blood requested')) + '</strong><small>'
      + escapeHtml(localize(request.place)) + ' · ' + escapeHtml(localize(request.location)) + '</small></span><span class="urgency">'
      + escapeHtml(localize(request.when)) + '</span></div>').join('');
  }
  async function loadPublicRequests() {
    try {
      const response = await fetch('/api/blood-requests/public');
      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || 'Failed to load blood requests');
      }

      requests = (data.requests || []).map((request) => ({
        blood: request.blood_group,
        place: request.hospital_name,
        location: [
          request.hospital_district,
          request.hospital_province
        ].filter(Boolean).join(', '),
        units: request.quantity,
        when: new Date(request.created_at).toLocaleDateString(),
        priority: request.urgency === 'emergency'
          ? 'Emergency'
          : request.urgency === 'urgent'
            ? 'Urgent'
            : 'Routine'
      }));

      renderRequests();
      renderEmergencyList();

    } catch (error) {
      console.error('Load public blood requests error:', error);
      requests = [];
      renderRequests();
      renderEmergencyList();
    }
  }
  loadPublicRequests();

  const menu = document.getElementById('mobileMenu');
  const menuButton = document.getElementById('menuBtn');
  menuButton.addEventListener('click', () => {
    const isOpen = menu.hidden;
    menu.hidden = !isOpen;
    menuButton.setAttribute('aria-expanded', String(isOpen));
    menuButton.setAttribute('aria-label', isOpen ? 'Close navigation' : 'Open navigation');
  });
  menu.addEventListener('click', (event) => {
    if (event.target.closest('a')) {
      menu.hidden = true;
      menuButton.setAttribute('aria-expanded', 'false');
      menuButton.setAttribute('aria-label', 'Open navigation');
    }
  });

  const km = {
    'Skip to content': 'រំលងទៅមាតិកា', 'Donate blood. Save lives.': 'បរិច្ចាគឈាម សង្គ្រោះជីវិត',
    'Home': 'ទំព័រដើម', 'Find Blood': 'ស្វែងរកឈាម', 'Blood Banks': 'ធនាគារឈាម', 'Campaigns': 'យុទ្ធនាការ',
    'Become a donor': 'ក្លាយជាអ្នកបរិច្ចាគ', 'Become a Donor': 'ក្លាយជាអ្នកបរិច្ចាគឈាម',
    'Trusted blood donation platform': 'វេទិកាបរិច្ចាគឈាមដែលគួរឱ្យទុកចិត្ត',
    'Donate Blood,': 'បរិច្ចាគឈាម', 'Save Lives.': 'សង្គ្រោះជីវិត។',
    'Find verified donors, nearby blood banks, and local donation camps — all in one place.': 'ស្វែងរកអ្នកបរិច្ចាគដែលបានផ្ទៀងផ្ទាត់ ធនាគារឈាម និងកម្មវិធីបរិច្ចាគនៅជិតអ្នក នៅកន្លែងតែមួយ។',
    'Verified community': 'សហគមន៍ដែលបានផ្ទៀងផ្ទាត់', 'Help close to home': 'ជំនួយនៅជិតអ្នក',
    'Our community': 'សហគមន៍របស់យើង', 'Small act. Lasting impact.': 'សកម្មភាពតូច ផលប៉ះពាល់ដ៏មានតម្លៃ។',
    'Sample demonstration figures': 'តួលេខសម្រាប់បង្ហាញជាគំរូ', 'Our mission': 'បេសកកម្មរបស់យើង',
    'Building a healthier': 'កសាងសហគមន៍ដែលមានសុខភាពល្អ', 'community together': 'ជាមួយគ្នា',
    'BloodConnect makes it easier to connect people in need with donors and blood banks. Clear': 'BloodConnect ជួយភ្ជាប់អ្នកដែលត្រូវការឈាមជាមួយអ្នកបរិច្ចាគ និងធនាគារឈាម។ ព័ត៌មានច្បាស់លាស់',
    'information and timely connections can make every moment count.': 'និងការភ្ជាប់ទំនាក់ទំនងទាន់ពេលវេលា អាចជួយសង្គ្រោះជីវិត។',
    'BloodConnect makes it easier to connect people in need with donors and blood banks. Clear information and timely connections can make every moment count.': 'BloodConnect ជួយភ្ជាប់អ្នកដែលត្រូវការឈាមជាមួយអ្នកបរិច្ចាគ និងធនាគារឈាម។ ព័ត៌មានច្បាស់លាស់ និងការតភ្ជាប់ទាន់ពេលវេលាអាចជួយសង្គ្រោះជីវិត។',
    'See how': 'ស្វែងយល់ពីរបៀបដែល', 'BloodConnect helps': 'BloodConnect ជួយ', 'See how BloodConnect helps': 'ស្វែងយល់ពីរបៀបដែល BloodConnect ជួយ',
    'Language': 'ភាសា', 'Main navigation': 'ម៉ឺនុយមេ', 'BloodConnect home': 'ទំព័រដើម BloodConnect',
    'Faster blood response': 'ការឆ្លើយតបតម្រូវការឈាមឱ្យបានរហ័ស', 'Find relevant help without the extra searching.': 'ស្វែងរកជំនួយដែលសមស្របបានយ៉ាងងាយស្រួល។',
    'Verified donors': 'អ្នកបរិច្ចាគដែលបានផ្ទៀងផ្ទាត់', 'Build trust through a community-first platform.': 'កសាងទំនុកចិត្តតាមរយៈវេទិកាសហគមន៍។',
    'Stronger community': 'សហគមន៍រឹងមាំ', 'Bring donors, hospitals and blood banks closer.': 'ភ្ជាប់អ្នកបរិច្ចាគ មន្ទីរពេទ្យ និងធនាគារឈាមឱ្យកាន់តែជិតស្និទ្ធ។',
    'Find help nearby': 'ស្វែងរកជំនួយនៅជិតអ្នក', 'Connect with a blood donor': 'ភ្ជាប់ទំនាក់ទំនងជាមួយអ្នកបរិច្ចាគឈាម',
    'Search the sample request list by blood group or location.': 'ស្វែងរកសំណើគំរូតាមក្រុមឈាម ឬទីតាំង។',
    'See urgent requests': 'មើលសំណើបន្ទាន់', 'Blood group': 'ក្រុមឈាម', 'Any blood group': 'គ្រប់ក្រុមឈាម',
    'City, area or hospital': 'ទីក្រុង តំបន់ ឬមន្ទីរពេទ្យ', 'Province or capital': 'ខេត្ត ឬរាជធានី', 'All provinces': 'គ្រប់ខេត្ត',
    'Choose a Cambodian province': 'ជ្រើសរើសខេត្តនៅកម្ពុជា', 'Search donors': 'ស្វែងរកអ្នកបរិច្ចាគ',
    'Banteay Meanchey': 'បន្ទាយមានជ័យ', 'Battambang': 'បាត់ដំបង', 'Kampong Cham': 'កំពង់ចាម',
    'Kampong Chhnang': 'កំពង់ឆ្នាំង', 'Kampong Speu': 'កំពង់ស្ពឺ', 'Kampong Thom': 'កំពង់ធំ',
    'Kampot': 'កំពត', 'Kep': 'កែប', 'Koh Kong': 'កោះកុង', 'Kratie': 'ក្រចេះ',
    'Mondulkiri': 'មណ្ឌលគិរី', 'Oddar Meanchey': 'ឧត្តរមានជ័យ', 'Pailin': 'ប៉ៃលិន',
    'Preah Sihanouk': 'ព្រះសីហនុ', 'Preah Vihear': 'ព្រះវិហារ', 'Prey Veng': 'ព្រៃវែង',
    'Pursat': 'ពោធិ៍សាត់', 'Ratanakiri': 'រតនគិរី', 'Siem Reap': 'សៀមរាប',
    'Stung Treng': 'ស្ទឹងត្រែង', 'Svay Rieng': 'ស្វាយរៀង', 'Tboung Khmum': 'ត្បូងឃ្មុំ',
    'Urgent blood requests': 'សំណើឈាមបន្ទាន់', 'Demo requests': 'សំណើគំរូ', 'View all': 'មើលទាំងអស់',
    'No sample requests match that search. Try another group or location.': 'មិនមានសំណើគំរូដែលត្រូវនឹងការស្វែងរកនេះទេ។ សូមសាកល្បងក្រុមឈាម ឬទីតាំងផ្សេង។',
    'Partner network': 'បណ្តាញដៃគូ', 'Blood bank availability': 'ភាពអាចរកបាននៃធនាគារឈាម',
    'Example inventory status for demonstration only. Confirm availability with the blood bank.': 'ស្ថានភាពស្តុកនេះគ្រាន់តែជាឧទាហរណ៍ប៉ុណ្ណោះ។ សូមបញ្ជាក់ជាមួយធនាគារឈាម។',
    'Sample inventory': 'ស្តុកគំរូ', 'How it works': 'របៀបដំណើរការ', 'Four steps to make a difference': 'បួនជំហានដើម្បីជួយសង្គ្រោះជីវិត',
    'From joining the community to helping someone in need.': 'ចាប់ពីការចូលរួមសហគមន៍ រហូតដល់ការជួយអ្នកដែលត្រូវការ។',
    'Urgent blood': 'ត្រូវការឈាមបន្ទាន់', 'Every second matters.': 'រាល់វិនាទីមានតម្លៃ។', 'Help save a life.': 'ជួយសង្គ្រោះជីវិត។',
    'Looking for blood urgently? Share a request with the community and check the sample requests below.': 'ត្រូវការឈាមបន្ទាន់មែនទេ? ចែករំលែកសំណើជាមួយសហគមន៍ ហើយមើលសំណើគំរូខាងក្រោម។',
    'Request Blood': 'ស្នើសុំឈាម', 'View Emergency': 'មើលសំណើ', 'Requests': 'បន្ទាន់', 'View Emergency Requests': 'មើលសំណើឈាមបន្ទាន់',
    'Recent urgent requests': 'សំណើបន្ទាន់ថ្មីៗ', 'Demo': 'គំរូ', 'Give together': 'ចូលរួមផ្តល់ជាមួយគ្នា',
    'Upcoming blood donation camps': 'កម្មវិធីបរិច្ចាគឈាមនាពេលខាងមុខ', 'Find a community event and take part. Sample campaign information.': 'ស្វែងរកកម្មវិធីសហគមន៍ និងចូលរួម។ ព័ត៌មានយុទ្ធនាការគំរូ។',
    'All campaigns': 'យុទ្ធនាការទាំងអស់', 'Before you donate': 'មុនពេលបរិច្ចាគ', 'Donation benefits & eligibility': 'អត្ថប្រយោជន៍ និងលក្ខខណ្ឌនៃការបរិច្ចាគ',
    'General information only; a qualified service must confirm eligibility.': 'នេះជាព័ត៌មានទូទៅប៉ុណ្ណោះ។ សេវាឈាមដែលមានសមត្ថកិច្ចត្រូវបញ្ជាក់លក្ខខណ្ឌ។',
    'Help your community': 'ជួយសហគមន៍របស់អ្នក', 'Donated blood can support patients during treatment and recovery.': 'ឈាមដែលបានបរិច្ចាគអាចជួយអ្នកជំងឺក្នុងពេលព្យាបាល និងសម្រាកព្យាបាល។',
    'Make a shared impact': 'រួមគ្នាបង្កើតផលវិជ្ជមាន', 'Community donations help services prepare for patient needs.': 'ការបរិច្ចាគក្នុងសហគមន៍ជួយឱ្យសេវាសុខាភិបាលត្រៀមឈាមសម្រាប់អ្នកជំងឺ។',
    'Check eligibility': 'ពិនិត្យលក្ខខណ្ឌ', 'Age, health and donation rules vary. Follow local service guidance.': 'លក្ខខណ្ឌអាយុ សុខភាព និងការបរិច្ចាគអាចខុសគ្នា។ សូមអនុវត្តតាមការណែនាំក្នុងតំបន់។',
    'Updates': 'ព័ត៌មានថ្មីៗ', 'Latest news & announcements': 'ព័ត៌មាន និងសេចក្តីជូនដំណឹងថ្មីៗ',
    'Community information and sample announcements.': 'ព័ត៌មានសហគមន៍ និងសេចក្តីជូនដំណឹងគំរូ។', 'Campaign calendar': 'ប្រតិទិនយុទ្ធនាការ',
    'Community donation day': 'កម្មវិធីបរិច្ចាគឈាមសហគមន៍', 'Campus donor drive': 'យុទ្ធនាការបរិច្ចាគឈាមនៅសាកលវិទ្យាល័យ',
    'Neighborhood blood camp': 'កម្មវិធីបរិច្ចាគឈាមក្នុងសង្កាត់',
    'Explore sample community events and registration interactions.': 'ស្វែងយល់ពីកម្មវិធីសហគមន៍ និងការចុះឈ្មោះគំរូ។',
    'See campaigns': 'មើលយុទ្ធនាការ', 'Directory reminder': 'ចំណាំអំពីបញ្ជី',
    'Provider and donor listings are fictional examples for this demo.': 'បញ្ជីសេវាឈាម និងអ្នកបរិច្ចាគគ្រាន់តែជាឧទាហរណ៍សម្រាប់ការបង្ហាញនេះ។',
    'Browse directory': 'មើលបញ្ជី', 'Donation guidance': 'ការណែនាំអំពីការបរិច្ចាគ',
    'Ask a qualified blood service about local eligibility requirements.': 'សូមសាកសួរសេវាឈាមដែលមានសមត្ថកិច្ចអំពីលក្ខខណ្ឌក្នុងតំបន់។',
    'Questions': 'សំណួរ', 'Frequently asked questions': 'សំណួរដែលសួរញឹកញាប់',
    'Who can donate blood?': 'តើអ្នកណាអាចបរិច្ចាគឈាមបាន?',
    'Eligibility varies by location and individual health. A qualified blood service screens each donor.': 'លក្ខខណ្ឌអាស្រ័យលើទីតាំង និងសុខភាពរបស់មនុស្សម្នាក់ៗ។ សេវាឈាមដែលមានសមត្ថកិច្ចនឹងពិនិត្យអ្នកបរិច្ចាគ។',
    'How do I find a blood bank?': 'តើខ្ញុំអាចស្វែងរកធនាគារឈាមដោយរបៀបណា?',
    'Browse demonstration listings, then contact a real local provider to confirm services.': 'មើលបញ្ជីគំរូ រួចទាក់ទងសេវាឈាមក្នុងតំបន់ដើម្បីបញ្ជាក់សេវាកម្ម។',
    'Are requests and stock figures real?': 'តើសំណើ និងតួលេខស្តុកទាំងនេះជាព័ត៌មានពិតឬ?',
    'No. All profiles, requests, campaigns, stock statuses and counts are sample demonstration data.': 'ទេ។ ប្រវត្តិរូប សំណើ យុទ្ធនាការ ស្ថានភាពស្តុក និងតួលេខទាំងអស់ គឺជាទិន្នន័យគំរូ។',
    'Connecting people who need blood with donors, hospitals and blood banks.': 'ភ្ជាប់អ្នកដែលត្រូវការឈាមជាមួយអ្នកបរិច្ចាគ មន្ទីរពេទ្យ និងធនាគារឈាម។',
    'Quick links': 'តំណភ្ជាប់រហ័ស', 'Find a donor': 'ស្វែងរកអ្នកបរិច្ចាគ', 'Donation camps': 'កម្មវិធីបរិច្ចាគឈាម',
    'About BloodConnect': 'អំពី BloodConnect', 'Support': 'ជំនួយ', 'Help center': 'មជ្ឈមណ្ឌលជំនួយ',
    'Privacy information': 'ព័ត៌មានឯកជនភាព', 'Terms & conditions': 'លក្ខខណ្ឌប្រើប្រាស់', 'Contact us': 'ទាក់ទងយើង', 'Contact': 'ទំនាក់ទំនង',
    'Demo contact': 'ទំនាក់ទំនងគំរូ', 'Blood groups in the demo directory': 'ក្រុមឈាមក្នុងបញ្ជីគំរូ',
    'Sample hospital partners': 'មន្ទីរពេទ្យដៃគូគំរូ', 'Example community requests': 'សំណើសហគមន៍គំរូ',
    'Emergency services are always local': 'សេវាសង្គ្រោះបន្ទាន់ត្រូវទាក់ទងក្នុងតំបន់', 'Create an account': 'បង្កើតគណនី',
    'Choose donor or requester registration.': 'ជ្រើសរើសការចុះឈ្មោះជាអ្នកបរិច្ចាគ ឬអ្នកស្នើសុំឈាម។',
    'Share your details': 'ផ្តល់ព័ត៌មានរបស់អ្នក', 'Keep contact and request information current.': 'រក្សាព័ត៌មានទំនាក់ទំនង និងសំណើឱ្យទាន់សម័យ។',
    'Coordinate locally': 'សម្របសម្រួលក្នុងតំបន់', 'Contact the hospital directly to check availability.': 'ទាក់ទងមន្ទីរពេទ្យដោយផ្ទាល់ ដើម្បីពិនិត្យភាពអាចរកបាន។',
    'Confirm with care teams': 'បញ្ជាក់ជាមួយក្រុមសុខាភិបាល', 'Verify eligibility, supply, and appointments directly.': 'បញ្ជាក់លក្ខខណ្ឌ ស្តុកឈាម និងពេលណាត់ដោយផ្ទាល់។',
    'blood requested': 'ត្រូវការឈាម', 'requests': 'សំណើ', 'Requested:': 'បានស្នើសុំនៅ៖', 'Today': 'ថ្ងៃនេះ', 'Tomorrow': 'ថ្ងៃស្អែក',
    'Urgent': 'បន្ទាន់', 'Routine': 'ធម្មតា', 'Dec 28': '២៨ ធ្នូ', 'e.g. Phnom Penh': 'ឧ. ភ្នំពេញ', 'Open navigation': 'បើកម៉ឺនុយ', 'Close navigation': 'បិទម៉ឺនុយ',
    'Example status: available': 'ស្ថានភាពគំរូ៖ មាន', 'Example status: limited': 'ស្ថានភាពគំរូ៖ មានកំណត់',
    'Sample event · Phnom Penh': 'កម្មវិធីគំរូ · ភ្នំពេញ', 'Sample event · Kandal': 'កម្មវិធីគំរូ · កណ្ដាល', 'Sample event · Takeo': 'កម្មវិធីគំរូ · តាកែវ',
    'Learn what to expect and register with a local blood service.': 'ស្វែងយល់ពីអ្វីដែលត្រូវរំពឹង និងចុះឈ្មោះជាមួយសេវាឈាមក្នុងតំបន់។',
    'A demonstration campaign for community donors.': 'យុទ្ធនាការគំរូសម្រាប់អ្នកបរិច្ចាគក្នុងសហគមន៍។',
    'Check local provider details before attending.': 'ពិនិត្យព័ត៌មានសេវាឈាមក្នុងតំបន់មុនចូលរួម។', 'Join the community': 'ចូលរួមសហគមន៍',
    '© 2026 BloodConnect. Demonstration project.': '© ២០២៦ BloodConnect។ គម្រោងសាកល្បង។',
    'Phnom Penh': 'ភ្នំពេញ', 'Kandal': 'កណ្ដាល', 'Takeo': 'តាកែវ',
    'Central City Hospital': 'មន្ទីរពេទ្យសេនត្រាល់ស៊ីធី', 'Riverside Medical Center': 'មជ្ឈមណ្ឌលវេជ្ជសាស្ត្រ Riverside',
    'Community General Hospital': 'មន្ទីរពេទ្យទូទៅសហគមន៍', 'Central Blood Center': 'មជ្ឈមណ្ឌលឈាមសេនត្រាល់',
    'Riverside Blood Bank': 'ធនាគារឈាម Riverside', 'Community Donation Center': 'មជ្ឈមណ្ឌលបរិច្ចាគឈាមសហគមន៍',
  };
  function localize(text) { return currentLanguage === 'km' ? (km[text] || text) : text; }
  const textOriginals = new WeakMap();
  const attributeOriginals = new WeakMap();
  function applyLanguage(language) {
    const useKhmer = language === 'km';
    currentLanguage = language;
    document.documentElement.lang = useKhmer ? 'km' : 'en';
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    while (walker.nextNode()) {
      const node = walker.currentNode;
      if (!textOriginals.has(node)) textOriginals.set(node, node.nodeValue);
      const original = textOriginals.get(node);
      const trimmed = original.trim();
      const translated = useKhmer ? km[trimmed.replace(/\s+/g, ' ')] : null;
      if (translated) {
        const start = original.indexOf(trimmed);
        node.nodeValue = original.slice(0, start) + translated + original.slice(start + trimmed.length);
      } else if (!useKhmer) node.nodeValue = original;
    }
    for (const element of document.querySelectorAll('[placeholder],[aria-label],[alt]')) {
      if (!attributeOriginals.has(element)) attributeOriginals.set(element, {
        placeholder: element.getAttribute('placeholder'), ariaLabel: element.getAttribute('aria-label'), alt: element.getAttribute('alt'),
      });
      const original = attributeOriginals.get(element);
      for (const [attribute, key] of [['placeholder', 'placeholder'], ['aria-label', 'ariaLabel'], ['alt', 'alt']]) {
        if (original[key] === null) continue;
        element.setAttribute(attribute, useKhmer ? (km[original[key]] || original[key]) : original[key]);
      }
    }
    document.title = useKhmer ? 'BloodConnect | បរិច្ចាគឈាម សង្គ្រោះជីវិត' : 'BloodConnect | Donate Blood. Save Lives.';
    const description = document.querySelector('meta[name="description"]');
    if (description) description.content = useKhmer
      ? 'BloodConnect ជួយភ្ជាប់អ្នកបរិច្ចាគ និងអ្នកដែលត្រូវការឈាមនៅកម្ពុជា។'
      : 'BloodConnect helps donors, requesters, and hospital teams connect around blood donation.';
    document.querySelectorAll('#language,#languageMobile').forEach((select) => { select.value = useKhmer ? 'km' : 'en'; });
    document.querySelector('html').style.fontFamily = useKhmer ? '"Noto Sans Khmer",Inter,system-ui,sans-serif' : '';
    try { localStorage.setItem('bloodconnect-language', useKhmer ? 'km' : 'en'); } catch (_) { /* Language choice is optional. */ }
    renderRequests();
    renderEmergencyList();
    window.lucide?.createIcons?.();
  }
  const savedLanguage = (() => { try { return localStorage.getItem('bloodconnect-language'); } catch (_) { return null; } })();
  document.querySelectorAll('#language,#languageMobile').forEach((select) => select.addEventListener('change', () => applyLanguage(select.value)));
  if (savedLanguage === 'km') applyLanguage('km');
  window.lucide?.createIcons?.();
})();
