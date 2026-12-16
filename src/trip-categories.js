export const tripCategories = {
  Household: ['Rent','Electricity','Water','Cleaning','Repairs','Internet','Subscriptions'],
  Events: ['Venue','Catering','Decorations','Gifts','Supplies'],
  Transport: ['Flights','Trains','Buses','Ferries','Taxis & rideshare','Local transport','Vehicle rental','Fuel','Tolls','Parking','Travel'],
  Stay: ['Accommodation','Hotels','Homestays','Camping','Housekeeping & laundry'],
  'Food & drink': ['Food','Restaurants','Cafés & snacks','Groceries','Drinking water'],
  Experiences: ['Activities','Entry tickets','Tours & guides','Adventure sports','Equipment rental','Entertainment'],
  Essentials: ['Visas & permits','Travel insurance','Medical & pharmacy','SIM & internet','Baggage fees','Currency exchange fees'],
  'Other spending': ['Shopping','Souvenirs','Tips','Other'],
};
export const knownTripCategories = new Set(Object.values(tripCategories).flat());
