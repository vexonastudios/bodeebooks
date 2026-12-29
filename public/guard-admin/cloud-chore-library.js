// Starter tasks are suggestions only; parents review every assignment.
export const CHORE_CATEGORIES = Object.freeze([["care","Personal care"],["home","Bedroom & home"],["kitchen","Kitchen"],["laundry","Laundry"],["outdoors","Pets & outdoors"],["routines","Daily routines"]]);
export const CHORE_LIBRARY = Object.freeze([
  Object.freeze({"id":"teeth-morning","category":"care","title":"Brush teeth (morning)","icon":"brush","instructions":"Brush your teeth, rinse your toothbrush, and leave the sink tidy.","days":[0,1,2,3,4,5,6],"startTime":"07:00","dueTime":"08:00","coins":5}),
  Object.freeze({"id":"teeth-evening","category":"care","title":"Brush teeth (evening)","icon":"brush","instructions":"Brush your teeth before bed, rinse your toothbrush, and leave the sink tidy.","days":[0,1,2,3,4,5,6],"startTime":"19:00","dueTime":"20:30","coins":5}),
  Object.freeze({"id":"wash-face","category":"care","title":"Wash face","icon":"droplets","instructions":"Wash and dry your face, then hang up your towel.","days":[0,1,2,3,4,5,6],"startTime":"07:00","dueTime":"08:00","coins":5}),
  Object.freeze({"id":"comb-hair","category":"care","title":"Comb or brush hair","icon":"sparkles","instructions":"Comb or brush your hair and put your hair supplies away.","days":[0,1,2,3,4,5,6],"startTime":"07:00","dueTime":"08:00","coins":5}),
  Object.freeze({"id":"get-dressed","category":"care","title":"Get dressed","icon":"shirt","instructions":"Put on clean clothes and place pajamas where they belong.","days":[0,1,2,3,4,5,6],"startTime":"07:00","dueTime":"08:00","coins":5}),
  Object.freeze({"id":"bath-shower","category":"care","title":"Take a bath or shower","icon":"bath","instructions":"Follow your family bath or shower routine and put clothes and towels away.","days":[0,1,2,3,4,5,6],"startTime":"","dueTime":null,"coins":10}),
  Object.freeze({"id":"pajamas","category":"care","title":"Get ready for bed","icon":"moon","instructions":"Put on pajamas and place dirty clothes in the laundry basket.","days":[0,1,2,3,4,5,6],"startTime":"19:00","dueTime":"20:30","coins":5}),
  Object.freeze({"id":"make-bed","category":"home","title":"Make the bed","icon":"bed-double","instructions":"Straighten the sheets and blanket, then arrange your pillow.","days":[0,1,2,3,4,5,6],"startTime":"07:00","dueTime":"08:30","coins":5}),
  Object.freeze({"id":"put-away-toys","category":"home","title":"Put away toys","icon":"blocks","instructions":"Return toys and games to their places and leave the floor clear.","days":[0,1,2,3,4,5,6],"startTime":"","dueTime":null,"coins":10}),
  Object.freeze({"id":"tidy-bedroom","category":"home","title":"Tidy bedroom","icon":"house","instructions":"Put belongings away, clear the floor, and check under the bed.","days":[0,1,2,3,4,5,6],"startTime":"","dueTime":null,"coins":15}),
  Object.freeze({"id":"clear-desk","category":"home","title":"Clear the desk","icon":"pencil-ruler","instructions":"Put pencils, papers, books, and supplies in their places.","days":[1,2,3,4,5],"startTime":"","dueTime":null,"coins":10}),
  Object.freeze({"id":"vacuum-floor","category":"home","title":"Sweep or vacuum the floor","icon":"brush-cleaning","instructions":"Pick up loose items, sweep or vacuum the agreed area, and put the supplies away.","days":[6],"startTime":"","dueTime":null,"coins":20}),
  Object.freeze({"id":"dust-surfaces","category":"home","title":"Dust shelves and surfaces","icon":"sparkles","instructions":"Dust the agreed shelves and surfaces using the supplies your parent chose.","days":[6],"startTime":"","dueTime":null,"coins":15}),
  Object.freeze({"id":"put-away-shoes","category":"home","title":"Put away shoes","icon":"footprints","instructions":"Pair up shoes and put them on the rack or in the agreed place.","days":[0,1,2,3,4,5,6],"startTime":"","dueTime":null,"coins":5}),
  Object.freeze({"id":"set-table","category":"kitchen","title":"Set the table","icon":"utensils","instructions":"Set out the plates, cups, napkins, and utensils needed for the meal.","days":[0,1,2,3,4,5,6],"startTime":"","dueTime":null,"coins":10}),
  Object.freeze({"id":"clear-table","category":"kitchen","title":"Clear the table","icon":"utensils-crossed","instructions":"Bring dishes to the kitchen and put away items left on the table.","days":[0,1,2,3,4,5,6],"startTime":"","dueTime":null,"coins":10}),
  Object.freeze({"id":"wipe-table","category":"kitchen","title":"Wipe the table","icon":"spray-can","instructions":"Wipe the tabletop with the supplies your parent chose and leave it dry.","days":[0,1,2,3,4,5,6],"startTime":"","dueTime":null,"coins":10}),
  Object.freeze({"id":"wash-dishes","category":"kitchen","title":"Wash the dishes","icon":"cooking-pot","instructions":"Wash the dishes assigned to you, rinse them, and tidy the sink.","days":[0,1,2,3,4,5,6],"startTime":"","dueTime":null,"coins":20}),
  Object.freeze({"id":"load-dishwasher","category":"kitchen","title":"Load the dishwasher","icon":"layout-grid","instructions":"Load the dishes your parent assigned and leave the counter tidy.","days":[0,1,2,3,4,5,6],"startTime":"","dueTime":null,"coins":15}),
  Object.freeze({"id":"unload-dishwasher","category":"kitchen","title":"Unload the dishwasher","icon":"archive-restore","instructions":"Put clean dishes in their places. Leave sharp or hard-to-reach items for a parent.","days":[0,1,2,3,4,5,6],"startTime":"","dueTime":null,"coins":15}),
  Object.freeze({"id":"take-out-trash","category":"kitchen","title":"Take out the trash","icon":"trash-2","instructions":"Empty the agreed trash bins, put the bags in the outdoor bin, and replace liners.","days":[0,1,2,3,4,5,6],"startTime":"","dueTime":null,"coins":15}),
  Object.freeze({"id":"sort-recycling","category":"kitchen","title":"Sort the recycling","icon":"recycle","instructions":"Sort the agreed recyclable items and take them to the recycling bin.","days":[6],"startTime":"","dueTime":null,"coins":10}),
  Object.freeze({"id":"collect-laundry","category":"laundry","title":"Collect dirty laundry","icon":"shirt","instructions":"Bring dirty clothes and towels to the laundry basket.","days":[0,1,2,3,4,5,6],"startTime":"","dueTime":null,"coins":5}),
  Object.freeze({"id":"sort-laundry","category":"laundry","title":"Sort the laundry","icon":"list-filter","instructions":"Sort clothes into the groups your parent showed you.","days":[6],"startTime":"","dueTime":null,"coins":10}),
  Object.freeze({"id":"move-laundry","category":"laundry","title":"Move laundry to the dryer","icon":"washing-machine","instructions":"Move the load your parent approved to the dryer or drying rack.","days":[6],"startTime":"","dueTime":null,"coins":10}),
  Object.freeze({"id":"fold-laundry","category":"laundry","title":"Fold clean laundry","icon":"layers","instructions":"Fold the clean clothes or towels assigned to you.","days":[6],"startTime":"","dueTime":null,"coins":15}),
  Object.freeze({"id":"put-away-laundry","category":"laundry","title":"Put away clean laundry","icon":"archive","instructions":"Empty your clean laundry basket by putting clothes in the right drawers or closet.","days":[6],"startTime":"","dueTime":null,"coins":15}),
  Object.freeze({"id":"feed-pet","category":"outdoors","title":"Feed the pet","icon":"paw-print","instructions":"Give your pet the food and amount your parent has shown you.","days":[0,1,2,3,4,5,6],"startTime":"","dueTime":null,"coins":10}),
  Object.freeze({"id":"pet-water","category":"outdoors","title":"Give the pet fresh water","icon":"droplets","instructions":"Refresh the water bowl and wipe up any spills.","days":[0,1,2,3,4,5,6],"startTime":"","dueTime":null,"coins":5}),
  Object.freeze({"id":"walk-dog","category":"outdoors","title":"Walk the dog","icon":"dog","instructions":"Follow the route and dog-walking plan agreed with your parent.","days":[0,1,2,3,4,5,6],"startTime":"","dueTime":null,"coins":20}),
  Object.freeze({"id":"pet-area","category":"outdoors","title":"Tidy the pet area","icon":"paw-print","instructions":"Tidy your pet's toys, bedding, and agreed supplies.","days":[6],"startTime":"","dueTime":null,"coins":15}),
  Object.freeze({"id":"water-plants","category":"outdoors","title":"Water the plants","icon":"sprout","instructions":"Water only the plants your parent has chosen, using the agreed amount.","days":[6],"startTime":"","dueTime":null,"coins":10}),
  Object.freeze({"id":"yard-toys","category":"outdoors","title":"Put away outdoor toys","icon":"fence","instructions":"Return outdoor toys and play equipment to their places.","days":[0,1,2,3,4,5,6],"startTime":"","dueTime":null,"coins":10}),
  Object.freeze({"id":"bring-bins","category":"outdoors","title":"Bring in the trash bins","icon":"trash-2","instructions":"Return empty trash and recycling bins to their usual places.","days":[6],"startTime":"","dueTime":null,"coins":10}),
  Object.freeze({"id":"pack-backpack","category":"routines","title":"Pack the school bag","icon":"backpack","instructions":"Pack the books, papers, and supplies needed for the next school day.","days":[1,2,3,4,5],"startTime":"18:00","dueTime":"20:00","coins":10}),
  Object.freeze({"id":"unpack-backpack","category":"routines","title":"Unpack the school bag","icon":"backpack","instructions":"Take out papers for your parent and put books and supplies away.","days":[1,2,3,4,5],"startTime":"15:00","dueTime":"17:00","coins":5}),
  Object.freeze({"id":"empty-lunchbox","category":"routines","title":"Empty the lunch box","icon":"sandwich","instructions":"Empty leftovers and containers, then place washable items by the sink.","days":[1,2,3,4,5],"startTime":"15:00","dueTime":"17:00","coins":5}),
  Object.freeze({"id":"reading","category":"routines","title":"Read for 20 minutes","icon":"book-open","instructions":"Choose a book agreed with your parent and read for 20 minutes.","days":[0,1,2,3,4,5,6],"startTime":"","dueTime":null,"coins":15}),
  Object.freeze({"id":"coat-away","category":"routines","title":"Hang up coat and bag","icon":"shirt","instructions":"Hang your coat and bag in their places and leave the entryway clear.","days":[1,2,3,4,5],"startTime":"","dueTime":null,"coins":5}),
  Object.freeze({"id":"water-bottle","category":"routines","title":"Fill the water bottle","icon":"glass-water","instructions":"Rinse your water bottle, refill it, and put it with your daily supplies.","days":[0,1,2,3,4,5,6],"startTime":"07:00","dueTime":"08:00","coins":5}),
]);
export function chorePresetDefinition(preset,date) {
  return {title:preset.title,instructions:preset.instructions,startDate:date,endDate:null,days:[...preset.days],startTime:preset.startTime,dueTime:preset.dueTime,coins:preset.coins,missedCoins:0,targets:[],blockFrom:'start',approvalRequired:true};
}

const categories = new Map(CHORE_CATEGORIES);
const iconsByTitle = new Map(CHORE_LIBRARY.map(task => [task.title.toLocaleLowerCase(), task.icon]));
const searchText = new Map(CHORE_LIBRARY.map(task => [
  task.id, [task.title, task.instructions, categories.get(task.category)].join(' ').toLocaleLowerCase(),
]));

export function choreIcon(title) {
  return iconsByTitle.get(title.toLocaleLowerCase()) || 'list-checks';
}

export function findChorePresets(category, search) {
  const query = search.trim().toLocaleLowerCase();
  return CHORE_LIBRARY.filter(task =>
    (category === 'all' || task.category === category) && searchText.get(task.id).includes(query)
  );
}
