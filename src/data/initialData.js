// Default initial user plants with diverse schedule states (Overdue, Due Today, Upcoming)

const now = new Date();

function daysAgo(d) {
  const date = new Date(now);
  date.setDate(date.getDate() - d);
  date.setHours(9, 0, 0, 0);
  return date.toISOString();
}

export const INITIAL_PLANTS = [
  {
    id: 'plant-1',
    name: 'Monty',
    species: 'Monstera Deliciosa',
    category: 'Foliage / Tropical',
    room: 'Living Room',
    potSize: '10 inch Ceramic',
    light: 'Bright indirect',
    health: 'Thriving',
    petSafe: false,
    acquiredDate: '2024-03-15',
    imageUrl: '/plants/monstera-deliciosa.jpg',
    notes: 'Placed by the east-facing window. Pushing out a giant new fenestrated leaf!',
    // Care intervals in days
    intervals: {
      water: 7,
      fertilize: 21,
      prune: 45,
      mist: 3,
      rotate: 14,
      repot: 365
    },
    // Last performed ISO timestamps
    lastCare: {
      water: daysAgo(8), // OVERDUE by 1 day!
      fertilize: daysAgo(12),
      prune: daysAgo(45), // DUE TODAY!
      mist: daysAgo(1),
      rotate: daysAgo(10),
      repot: daysAgo(120)
    },
    snoozedUntil: {}
  },
  {
    id: 'plant-2',
    name: 'Apollo',
    species: 'Snake Plant (Sansevieria)',
    category: 'Succulent / Foliage',
    room: 'Bedroom',
    potSize: '8 inch Terracotta',
    light: 'Low to medium',
    health: 'Thriving',
    petSafe: false,
    acquiredDate: '2023-11-20',
    imageUrl: '/plants/snake-plant.jpg',
    notes: 'Very hardy. Only water when the soil is completely dry from top to bottom.',
    intervals: {
      water: 14,
      fertilize: 60,
      prune: 90,
      mist: 0,
      rotate: 30,
      repot: 730
    },
    lastCare: {
      water: daysAgo(14), // DUE TODAY!
      fertilize: daysAgo(40),
      prune: daysAgo(30),
      mist: daysAgo(0),
      rotate: daysAgo(15),
      repot: daysAgo(200)
    },
    snoozedUntil: {}
  },
  {
    id: 'plant-3',
    name: 'Fiona',
    species: 'Fiddle Leaf Fig',
    category: 'Tree / Indoor Tree',
    room: 'Living Room',
    potSize: '12 inch Planter',
    light: 'Bright filtered light',
    health: 'Healthy',
    petSafe: false,
    acquiredDate: '2024-01-10',
    imageUrl: '/plants/fiddle-leaf-fig.jpg',
    notes: 'Sensitive to drafts. Clean leaves monthly with microfiber cloth.',
    intervals: {
      water: 8,
      fertilize: 28,
      prune: 60,
      mist: 4,
      rotate: 14,
      repot: 365
    },
    lastCare: {
      water: daysAgo(3), // Upcoming in 5 days
      fertilize: daysAgo(28), // DUE TODAY!
      prune: daysAgo(20),
      mist: daysAgo(4), // DUE TODAY!
      rotate: daysAgo(7),
      repot: daysAgo(180)
    },
    snoozedUntil: {}
  },
  {
    id: 'plant-4',
    name: 'Penny',
    species: 'Pilea (Chinese Money Plant)',
    category: 'Succulent / Foliage',
    room: 'Office Desk',
    potSize: '6 inch Ceramic',
    light: 'Bright indirect',
    health: 'Thriving',
    petSafe: true,
    acquiredDate: '2024-05-01',
    imageUrl: '/plants/pilea-peperomioides.jpg',
    notes: 'Has 2 baby pups sprouting! Rotates towards the monitor light weekly.',
    intervals: {
      water: 6,
      fertilize: 28,
      prune: 45,
      mist: 4,
      rotate: 7,
      repot: 365
    },
    lastCare: {
      water: daysAgo(2), // Upcoming in 4 days
      fertilize: daysAgo(14),
      prune: daysAgo(10),
      mist: daysAgo(2),
      rotate: daysAgo(7), // DUE TODAY!
      repot: daysAgo(90)
    },
    snoozedUntil: {}
  },
  {
    id: 'plant-5',
    name: 'Serena',
    species: 'Peace Lily',
    category: 'Flowering / Foliage',
    room: 'Balcony / Covered',
    potSize: '8 inch Self-Watering',
    light: 'Partial shade',
    health: 'Needs Attention',
    petSafe: false,
    acquiredDate: '2024-02-14',
    imageUrl: '/plants/peace-lily.jpg',
    notes: 'Leaves droop quickly when thirsty. Showing 2 fresh white blooms.',
    intervals: {
      water: 5,
      fertilize: 40,
      prune: 30,
      mist: 3,
      rotate: 21,
      repot: 365
    },
    lastCare: {
      water: daysAgo(6), // OVERDUE by 1 day!
      fertilize: daysAgo(20),
      prune: daysAgo(15),
      mist: daysAgo(3), // DUE TODAY!
      rotate: daysAgo(10),
      repot: daysAgo(110)
    },
    snoozedUntil: {}
  }
];

export const INITIAL_ACTIVITY_LOGS = [
  {
    id: 'log-1',
    plantId: 'plant-1',
    plantName: 'Monty',
    activity: 'water',
    timestamp: daysAgo(8),
    notes: 'Gave 500ml filtered water until slight drain run-off.'
  },
  {
    id: 'log-2',
    plantId: 'plant-2',
    plantName: 'Apollo',
    activity: 'water',
    timestamp: daysAgo(14),
    notes: 'Bottom watered for 20 minutes.'
  },
  {
    id: 'log-3',
    plantId: 'plant-3',
    plantName: 'Fiona',
    activity: 'mist',
    timestamp: daysAgo(4),
    notes: 'Misted upper crown leaves.'
  },
  {
    id: 'log-4',
    plantId: 'plant-4',
    plantName: 'Penny',
    activity: 'fertilize',
    timestamp: daysAgo(14),
    notes: 'Diluted organic seaweed feed.'
  },
  {
    id: 'log-5',
    plantId: 'plant-5',
    plantName: 'Serena',
    activity: 'prune',
    timestamp: daysAgo(15),
    notes: 'Snipped 2 spent dry flower stems.'
  }
];
