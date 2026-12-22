export const teams = [
  {
    id: "jamaica",
    name: "Jamaica",
    colour: "#e2b43a",
    crest: "assets/jamaica.jpg",
    ink: "#1a1404",
    players: [
      { id: "mike", name: "Mike" },
      { id: "lenny", name: "Lenny" },
      { id: "mahi", name: "Mahi" },
      { id: "ma", name: "Ma" },
      { id: "shireen", name: "Shireen" }
    ]
  },
  {
    id: "barbados",
    name: "Barbados",
    colour: "#3d7ec4",
    crest: "assets/barbados.jpg",
    ink: "#f4f8ff",
    players: [
      { id: "lee", name: "Lee" },
      { id: "kaily", name: "Kaily" },
      { id: "losh", name: "Losh" },
      { id: "vassi", name: "Vassi" },
      { id: "trivesh", name: "Trivesh" }
    ]
  },
  {
    id: "trinidad",
    name: "Trinidad",
    colour: "#d4534c",
    crest: "assets/trinidad.jpg",
    ink: "#fff6f5",
    players: [
      { id: "seshni", name: "Seshni" },
      { id: "tracy", name: "Tracy" },
      { id: "sadhana", name: "Sadhana" },
      { id: "angath", name: "Angath" },
      { id: "jaden", name: "Jaden" }
    ]
  },
  {
    id: "bahamas",
    name: "Bahamas",
    colour: "#1f9a90",
    crest: "assets/bahamas.jpg",
    ink: "#04211e",
    players: [
      { id: "premie", name: "Premie" },
      { id: "liyah", name: "Liyah" },
      { id: "shanelle", name: "Shanelle" },
      { id: "antan", name: "Antan" },
      { id: "thatha", name: "Thatha" }
    ]
  }
];

export const notes = [
  "Mahi plays with a partner, or takes the easier mark.",
  "Ma, Losh and Thatha take the short course or a chair.",
  "Spoon snap pairs people of a similar age."
];

export const poses = [
  { id: "wall-sit", name: "Wall-sit", seated: "Seated march, knees lifting" },
  { id: "tree", name: "Tree pose", seated: "Seated ankle alphabet" },
  { id: "warrior", name: "Warrior II", seated: "Seated twist" },
  { id: "chair", name: "Chair pose", seated: "Hands on knees, slow breath count" },
  { id: "flamingo", name: "Flamingo", seated: "Seated heel lifts" },
  { id: "hero", name: "Superhero", seated: "Arms wide, hold the smile" }
];

export const bounties = [
  { id: "thatha", name: "Thatha laughing", detail: "A real laugh, not a pose he hates." },
  { id: "cheer", name: "The veranda cheer", detail: "The whole team in one frame. Chairs count. One wave at the camera." },
  { id: "generations", name: "Oldest and youngest", detail: "The oldest and the youngest on your team, side by side." },
  { id: "shadow", name: "Shadow animal", detail: "Hands on a wall. Make your team's animal if you can." },
  { id: "sky", name: "The sky right now", detail: "Point the phone up. Cloud, moon, or just blue." },
  { id: "blue-bird", name: "Blue bird", detail: "Any blue bird, on purpose." },
  { id: "sunset", name: "Four colours at sunset", detail: "Gold, blue, red, and teal in one frame." },
  { id: "meal", name: "Meal mid-cook", detail: "The pot, the hands, the steam." },
  { id: "shell", name: "A shell with a face", detail: "The face can be generous." },
  { id: "decoration", name: "Christmas, out of place", detail: "A decoration where it does not belong." },
  { id: "sign", name: "The estate sign", detail: "Caribbean Estates, readable." },
  { id: "pose-photo", name: "Someone mid-pose", detail: "The hold, caught in the act." }
];

const play = {
  "sock-toss": {
    blurb: "Ten throws at a bucket. Each sock that stays in is a point.",
    about: "Set a bucket or a bowl on the floor and mark a throwing line. Each team gets ten throws in total, shared around. A sock that stays in the bucket counts as 1. One that bounces out does not. Elders step closer to the bucket. Mahi throws at a wider bucket. The captain writes how many went in. Highest number wins."
  },
  "parade": {
    blurb: "Dress in your colour and give one short cheer.",
    about: "Each team puts on its colour, gold, blue, red, or teal, and walks in together. Then you do one cheer, a chant, a clap, or a line of a song, for about fifteen seconds. The rest of the house, or the elders, decide the order they loved. First gets 4 cup points, then 3, 2, and 1. Type those points straight onto the sheet."
  },
  trivia: {
    blurb: "Ten questions on the Caribbean, Christmas, and this family.",
    about: "Someone reads ten questions. They can be about the islands, Christmas, or stories this family actually knows. The team huddles and gives one answer. Elders can captain the huddle so nobody talks over them. A right answer is 1. Write how many the team got, out of 10. Most right wins."
  },
  "egg-spoon": {
    blurb: "Carry an egg on a spoon. The fastest team wins.",
    about: "Balance an egg, or a ping-pong ball, on a spoon and walk the course. If it drops, only that person restarts their own leg. Everyone else keeps their place. Ma, Losh, and Thatha walk a shorter leg. Mahi goes with a partner. Time the whole team in seconds. The fastest team wins, so a smaller time is better."
  },
  balloons: {
    blurb: "Toss a balloon and step back after every catch.",
    about: "Two people face each other and toss a water balloon. A soft ball works if you want to stay dry. After each catch, both take one step back. Continue until the balloon breaks or someone misses. Sitting and tossing is allowed. Pair people of a similar size. Write how many steps apart they were on the last good catch. Further is better."
  },
  beanbag: {
    blurb: "Three throws into zones worth 1, 3, and 5.",
    about: "Mark three patches on the ground, or three bowls, worth 1, 3, and 5. Each person gets three throws with a beanbag, a rolled sock, or a small ball. Younger players stand further back. Add the team's points and write the total. The highest total wins."
  },
  "cup-stack": {
    blurb: "Build a cup pyramid and unstack it before the minute ends.",
    about: "Two people and a pile of plastic cups. They have sixty seconds to build a pyramid and then unstack it back into one pile. That finished up-and-down is one stack. Sitting is fine. When the minute ends, the next pair can go. Write how many full stacks the team finished. More stacks wins."
  },
  charades: {
    blurb: "Act a word in silence. The team guesses.",
    about: "One person acts a word. No talking, and no pointing at the real object. The rest of the team shouts guesses. Use Christmas, the estate, films, and family jokes. Take turns acting, about a minute each. Write how many the team guessed. Most guessed wins."
  },
  thirty: {
    blurb: "Describe names for thirty seconds. Do not say the word.",
    about: "One player talks for thirty seconds and tries to get the team to say as many names as possible. They can describe, but they cannot say the name itself. Use this house: the food, the drive down, the beach, Christmas with Ma. The team calls the answers out. Play five rounds and rotate who describes. Write the total the team got right. This page only keeps the score. It does not deal a deck."
  },
  impostor: {
    blurb: "Give clues. Find the person whose word is different.",
    about: "Most players share one secret word. One or two impostors get a different word, or no word at all. You go around the circle and each say a clue, without saying the word. Then you talk and vote someone out. Eight to ten people play. Everyone else watches. A vote only removes you from that round. When a side wins, the captain types cup points for the teams on the winning side. This page does not hand out the words."
  },
  pictionary: {
    blurb: "Draw a word in sixty seconds. The team guesses.",
    about: "One person draws. Their team guesses. They have sixty seconds. No letters, and the drawer does not talk. Elders can describe the word out loud instead of drawing if they would rather. Rotate who draws. Write how many the team guessed."
  },
  sponge: {
    blurb: "Pass a soaked sponge down the line into a bucket.",
    about: "Soak a sponge in a bowl. Pass it hand to hand along the team and squeeze what is left into a bucket at the end. Elders can sit and receive the sponge. Younger players do the carrying. Look at the bucket together and agree a fill score from 0 to 10. Write that number. The fullest bucket wins."
  },
  limbo: {
    blurb: "Optional. Lean under a bar that starts high.",
    about: "Optional. Hold a broom or a pool noodle level. People lean back and pass under it. Start the bar high so elders, and anyone who wants an easy go, can pass. Lower it only while people are still laughing. Having a go matters as much as getting low. Agree a team score out of 10. Stop if anyone is uncomfortable."
  },
  tug: {
    blurb: "Optional. Best of three pulls, three people a side.",
    about: "Optional. Use a rope or a rolled towel. Best of three pulls. No more than three people hold the rope. Someone may sit and be the anchor. Match people by size. Stop the moment it feels like a strain. Write how many rounds the team won."
  },
  "green-light": {
    blurb: "Thumb up only when the caller really says green.",
    about: "Everyone stays seated. A caller says green light or red light, and sometimes slips in another colour. You raise a thumb only when the call is truly green. A thumb on red, or a thumb that comes too late, misses. Play thirty seconds a round, five rounds. Write the team's total correct."
  },
  "spoon-snap": {
    blurb: "First hand on the spoon when the real word is called.",
    about: "Put one spoon in the middle. Two people face each other. A caller reads words, and most of them are decoys. When the agreed word lands, the first hand on the spoon takes the round. Pair people of a similar age. Thatha is never across from Mahi. Write how many rounds each team won."
  },
  "stop-on-ten": {
    blurb: "Eyes closed. Say stop when you think ten seconds are up.",
    about: "This is a quiet timing game. Everyone closes their eyes. Someone says go. You count in your head and say stop when you believe ten seconds have passed. A phone timer shows the truth. Stop at 8 seconds and you were 2 off. Stop at 13 and you were 3 off. Each team sends the person who landed closest. Write how many seconds they were off 10. A smaller number is better, because closer to ten wins."
  },
  "slow-race": {
    blurb: "Last to finish wins, but your feet must keep moving.",
    about: "The last person to arrive wins. Feet have to keep moving the whole way. No freezing, and no waiting it out. The course is about five metres, or three slow steps on the short line for Ma, Losh, and Thatha. Time the last walker. Write the seconds. A longer time wins."
  },
  "odd-one": {
    blurb: "Four words. The team names the one that does not belong.",
    about: "Read four words. Three belong together and one does not. Mango, banana, hammer, litchi: hammer is the odd one. The team has ten seconds to confer and name it. Play eight rounds. Write how many the team got right."
  },
  "count-jar": {
    blurb: "Guess how many are in the jar. Closest wins.",
    about: "Fill a jar with sweets, shells, or bottle tops. Each person writes one guess and keeps it hidden. Then tip the jar and count for real. The team's score is how far their best guess was from the true number. Off by 4 beats off by 20. Write that gap. A smaller gap wins."
  },
  "memory-tray": {
    blurb: "Look at ten objects, then name the ones you remember.",
    about: "Put about ten small things on a tray. A spoon, a key, a shell, a clip. The team looks for twenty seconds. Cover the tray. They name what they remember. Mahi can build the list with a partner. Write how many the team named. More is better."
  },
  "the-route": {
    blurb: "Hear five silly steps once, then do them in order.",
    about: "One person reads five silly steps a single time, then stays in the chair. Touch the door, spin, clap twice, name a fruit, sit. Another player does the steps in that order. A point for each step done in the right place, up to 5. Write the team's score."
  },
  "silent-captain": {
    blurb: "One person talks. Everyone else stays quiet and follows.",
    about: "Pick one voice. That person directs a small job: build a cup tower, or pass a balloon down the line without hands. Nobody else may speak. Score out of 5. Full marks if the job gets done and the rest of the team stays silent. Write that score."
  },
  "who-goes": {
    blurb: "Twenty seconds to choose who takes the next turn.",
    about: "The team has twenty seconds to pick who does the next little challenge. Then that person does it. You score a point if they manage it, and another point if they had not already had a turn. The aim is to share the go, not to send the same person every time. Write the team's points."
  },
  "know-your-people": {
    blurb: "Write your team's finishing order before they start.",
    about: "Before a tiny task, the captain writes the order they think their own teammates will finish in. Then you run the task. Stack three cups, or walk to the gate and back. Compare the written order with what happened. A point for each place the captain got right. Write that number."
  },
  "the-briefing": {
    blurb: "Study a sketch, describe it, and a teammate redraws it.",
    about: "One person studies a simple sketch for fifteen seconds. Six shapes are enough: a house, a sun, a zigzag. They hand the paper back and describe what they saw. A teammate draws what they heard. A point for each shape that lands in roughly the right place. Write how many landed."
  },
  "wrong-hand": {
    blurb: "Draw a star with the hand you do not write with.",
    about: "Everyone draws a star using the other hand. If you write with the right, use the left. Everybody is bad at this, and that is the game. The other teams' elders judge the stars for charm, not for a perfect shape. Agree a score out of 10 for the team and write it."
  },
  "name-five": {
    blurb: "One person names five things in a category, in twenty seconds.",
    about: "Call a category someone can answer from the chair. Five green things you can see. Five Christmas foods. Five sounds outside. One person, twenty seconds. Rotate who answers so the same voice does not take every turn. Write how many good answers the team landed."
  },
  "sound-map": {
    blurb: "Go quiet, then list every sound you actually heard.",
    about: "The team goes quiet for twenty seconds and listens. Then you list every sound: a bird, the fridge, the road, someone in the kitchen. Only count sounds that were really there. Write how many true sounds the team caught."
  },
  "house-minute": {
    blurb: "Volunteer only. Thirty seconds of something only you can do.",
    about: "Volunteer only. Nobody is pushed into a turn. One person has about thirty seconds to do something only they can do. A step of a recipe, a chorus, a knot, four lines of a story. The elders judge the delight, not the polish. Score out of 10. Skip the turn if someone would rather watch."
  },
  "keep-up": {
    blurb: "Keep a balloon in the air. Count the taps.",
    about: "One balloon. The team keeps it off the floor. A tap is a touch that sends it back up. Sitting and reaching counts. When it lands, that round ends. Play three rounds and add the taps. Write the total."
  },
  "bottle-flip": {
    blurb: "Flip a water bottle. Ten tries.",
    about: "A partly filled plastic bottle. Each person gets turns until the team has had ten flips. A landing that stays up counts as 1. Write how many landed."
  },
  "paper-plane": {
    blurb: "Fold a plane. The furthest flight wins.",
    about: "Each team folds one plane. Three throws. Measure the best throw in steps, heel to toe, from the line to where it first touches down. Write that number of steps."
  },
  "coin-slide": {
    blurb: "Slide coins across the table into a bowl.",
    about: "A bowl at the far side of the table. Each person slides three coins. One that stays in the bowl counts as 1. Write the team's total."
  },
  "sandal-toss": {
    blurb: "Throw a sandal. Furthest landing wins.",
    about: "One sandal, three throws. The thrower stands still. Measure the best throw in steps. Write that number."
  },
  "orange-pass": {
    blurb: "Pass an orange chin to chin. Fastest team wins.",
    about: "Line up. Pass an orange from chin to chin with no hands. If it drops, that pass starts again. Time the team in seconds. A smaller time is better. Someone seated can receive with their hands and pass it on."
  },
  "mini-putt": {
    blurb: "One cup, one ball, as few taps as you can.",
    about: "A cup on its side is the hole. Each person putts a ball, a lime, or a rolled sock into it. Add every tap. Write the team's total. Fewer taps is better."
  },
  "hot-potato": {
    blurb: "Pass the potato until the song stops.",
    about: "Pass a potato, a sock, or a spoon while someone hums. When they stop, the person holding it is out of that round. A round the team survives counts as 1. Play until you have had five stops. Write how many rounds the team still had people in."
  },
  statues: {
    blurb: "Dance, then freeze. The elders judge.",
    about: "Play a song from a phone. When it stops, freeze. Ma, Losh, and Thatha can judge from their chairs. The best freeze wins the round. Play four rounds. Type the cup points, 4 for first."
  },
  "blind-taste": {
    blurb: "Taste with your eyes closed. Name it.",
    about: "Three small bites or sips, eyes closed. Christmas food from the house. The team confers and names each one. Write how many they got right, out of 3."
  },
  categories: {
    blurb: "A category. As many true answers as you can in a minute.",
    about: "Call a category anyone can answer from a chair. Things in this room. Christmas foods. Places the family has driven. One minute. No repeats. Write how many good answers the team gave."
  },
  "who-am-i": {
    blurb: "Questions until the team names the person.",
    about: "One player thinks of someone this family knows. The team asks yes or no questions. They have one minute. A correct name counts as 1. Five people. Write how many the team named."
  }
};

function game(partial) {
  return { entry: "rank", higher: true, tags: [], ...partial, ...(play[partial.id] || {}) };
}

export const games = [
  game({
    id: "sock-toss",
    name: "Sock toss",
    group: "Yard",
    unit: "Socks in",
    tags: ["afternoon", "outdoor", "physical", "all-ages", "team", "quick"],
    blurb: "Ten throws. Each sock in the bucket counts as 1.",
    how: "Ten throws per team. Elders step closer. Mahi gets a wider bucket. Write the number that went in. Higher wins."
  }),
  game({
    id: "parade",
    name: "Parade and cheer",
    group: "Talk",
    entry: "points",
    unit: "Cup points",
    tags: ["morning", "afternoon", "outdoor", "creative", "all-ages", "team"],
    blurb: "Colours on. A fifteen-second cheer. Judges give 4, 3, 2 and 1.",
    how: "Each team walks in wearing its colour and does one short cheer. Type the cup points you are giving them. 4 is first."
  }),
  game({
    id: "trivia",
    name: "Trivia",
    group: "Talk",
    unit: "Correct",
    tags: ["evening", "indoor", "chill", "all-ages", "team"],
    blurb: "Ten questions. Elders captain. Most right wins.",
    how: "Caribbean, Christmas, and this family. Teams confer. Write how many they got right, out of 10."
  }),
  game({
    id: "egg-spoon",
    name: "Egg and spoon",
    group: "Yard",
    higher: false,
    unit: "Seconds",
    tags: ["afternoon", "outdoor", "physical", "silly", "all-ages", "team"],
    blurb: "Fastest team. A drop restarts that person's leg only.",
    how: "Short course. Ma, Losh and Thatha walk a shorter leg. Mahi goes with a partner. Write the team's time in seconds. Lower is better."
  }),
  game({
    id: "balloons",
    name: "Water balloons",
    group: "Yard",
    pick: true,
    unit: "Steps apart",
    tags: ["afternoon", "outdoor", "physical", "silly", "1v1"],
    blurb: "Pairs toss and step back. Last whole balloon wins.",
    how: "Seated tossing counts. Match pairs loosely by size, not by age. Write how many steps apart the last catch was."
  }),
  game({
    id: "beanbag",
    name: "Beanbag",
    group: "Yard",
    unit: "Points",
    tags: ["afternoon", "outdoor", "physical", "all-ages", "team"],
    blurb: "Three throws. Zones can be worth 1, 3 and 5.",
    how: "Younger players stand further back. Write the team's total."
  }),
  game({
    id: "cup-stack",
    name: "Cup stack",
    group: "Yard",
    pick: true,
    unit: "Stacks won",
    tags: ["afternoon", "indoor", "quick", "1v1", "team"],
    blurb: "Sixty seconds. Two people a round. Seated is fine.",
    how: "Build a pyramid and unstack it before the minute ends. That is one stack. Rotate who plays. Write how many stacks the team finished."
  }),
  game({
    id: "charades",
    name: "Charades",
    group: "Talk",
    pick: true,
    unit: "Guessed",
    tags: ["evening", "indoor", "creative", "silly", "all-ages", "team", "no-props"],
    blurb: "Family prompts. Most guessed.",
    how: "Christmas, the estate, and inside jokes. Rotate actors. Write how many the team got."
  }),
  game({
    id: "thirty",
    name: "30 Seconds",
    group: "Talk",
    pick: true,
    unit: "Correct",
    tags: ["evening", "indoor", "team", "all-ages"],
    blurb: "Family deck. Five rounds.",
    how: "This house, the food, the drive, Christmas with Ma. Five rounds. Write the team's total correct."
  }),
  game({
    id: "impostor",
    name: "Impostor",
    group: "Talk",
    entry: "points",
    pick: true,
    unit: "Cup points",
    tags: ["late-night", "indoor", "team", "chaos"],
    blurb: "Pass the phone. The winning side's teams get the points you type.",
    how: "Eight to ten play. Everyone else is the chorus. A round can knock you out of the round only. Type cup points for each team you want to reward."
  }),
  game({
    id: "pictionary",
    name: "Pictionary",
    group: "Talk",
    pick: true,
    unit: "Guessed",
    tags: ["evening", "indoor", "creative", "all-ages", "team"],
    blurb: "One drawer, sixty seconds. Elders may describe instead of draw.",
    how: "Rotate the drawer. Write how many the team guessed."
  }),
  game({
    id: "sponge",
    name: "Sponge and bucket",
    group: "Yard",
    unit: "Fill score",
    tags: ["afternoon", "outdoor", "physical", "silly", "team"],
    blurb: "Pass a soaked sponge. Most water in the bucket.",
    how: "Elders can sit and receive. Younger players carry. Agree a fill score, 0 to 10, and write it."
  }),
  game({
    id: "limbo",
    name: "Limbo",
    group: "Yard",
    pick: true,
    unit: "Score",
    tags: ["afternoon", "outdoor", "physical", "silly", "all-ages"],
    blurb: "Optional. The bar starts high.",
    how: "Points for having a go matter as much as winning. Agree a team score out of 10."
  }),
  game({
    id: "tug",
    name: "Tug of war",
    group: "Yard",
    pick: true,
    unit: "Rounds won",
    tags: ["afternoon", "outdoor", "physical", "team"],
    blurb: "Optional. Stop if it feels wrong.",
    how: "Best of three. Max three on the rope. A seated anchor is allowed. Match people by size. Write rounds won."
  }),
  game({
    id: "green-light",
    name: "Green light",
    group: "Mind",
    unit: "Correct",
    tags: ["morning", "indoor", "chill", "all-ages", "no-props", "quick"],
    blurb: "Thumbs up only when the call is green.",
    how: "Thirty seconds a round, five rounds. Seated. Write the team's total correct."
  }),
  game({
    id: "spoon-snap",
    name: "Spoon snap",
    group: "Mind",
    pick: true,
    unit: "Rounds won",
    tags: ["afternoon", "indoor", "1v1", "quick", "silly"],
    blurb: "First hand on the spoon. Pair similar ages.",
    how: "A word is called. First hand on the spoon takes the round. Thatha is not across from Mahi. Write rounds won."
  }),
  game({
    id: "stop-on-ten",
    name: "Stop on ten",
    group: "Mind",
    higher: false,
    pick: true,
    unit: "Seconds off",
    tags: ["morning", "indoor", "chill", "all-ages", "no-props", "quick"],
    blurb: "Eyes closed. Say stop at ten seconds.",
    how: "Each team enters their best attempt, as how many seconds they were off 10. Lower is better."
  }),
  game({
    id: "slow-race",
    name: "Slow race",
    group: "Yard",
    pick: true,
    unit: "Seconds",
    tags: ["afternoon", "outdoor", "silly", "physical", "all-ages"],
    blurb: "Last to arrive wins. Feet must keep moving.",
    how: "Five metres, or three steps on the short line. Write the time. Higher is better."
  }),
  game({
    id: "odd-one",
    name: "Odd one out",
    group: "Mind",
    unit: "Correct",
    tags: ["morning", "indoor", "chill", "all-ages", "no-props", "quick", "team"],
    blurb: "Four words. Ten seconds to confer.",
    how: "Eight rounds. Write how many the team got."
  }),
  game({
    id: "count-jar",
    name: "Count the jar",
    group: "Mind",
    higher: false,
    pick: true,
    unit: "Sweets off",
    tags: ["afternoon", "indoor", "chill", "all-ages", "team"],
    blurb: "One written guess each. Closest scores.",
    how: "After you count the jar, write how far the team's best guess was. Lower is better."
  }),
  game({
    id: "memory-tray",
    name: "Memory tray",
    group: "Mind",
    unit: "Items named",
    tags: ["morning", "indoor", "chill", "all-ages", "team"],
    blurb: "Ten things. Twenty seconds of looking.",
    how: "Cover the tray. Mahi can share a list with a partner. Write how many the team named."
  }),
  game({
    id: "the-route",
    name: "The route",
    group: "Mind",
    pick: true,
    unit: "Steps remembered",
    tags: ["morning", "indoor", "chill", "all-ages"],
    blurb: "Five silly steps, read once.",
    how: "One player walks them in order. The reader can stay in the chair. A point per step, max 5."
  }),
  game({
    id: "silent-captain",
    name: "Silent captain",
    group: "Lead",
    pick: true,
    unit: "Score",
    tags: ["afternoon", "indoor", "team"],
    blurb: "One voice directs the team.",
    how: "Build a cup tower or pass a balloon. Score out of 5. Full marks if it gets done and nobody else speaks."
  }),
  game({
    id: "who-goes",
    name: "Who goes",
    group: "Lead",
    pick: true,
    unit: "Points",
    tags: ["afternoon", "team", "quick", "all-ages"],
    blurb: "Twenty seconds to pick the person.",
    how: "A point for the result of the little challenge, and a point if that person had not had a turn yet."
  }),
  game({
    id: "know-your-people",
    name: "Know your people",
    group: "Lead",
    unit: "Places right",
    tags: ["afternoon", "team", "chill", "all-ages"],
    blurb: "Predict your own team's order before they start.",
    how: "The captain writes the finishing order, then you run the tiny task. A point per place they got right."
  }),
  game({
    id: "the-briefing",
    name: "The briefing",
    group: "Lead",
    pick: true,
    unit: "Shapes landed",
    tags: ["evening", "indoor", "creative", "team"],
    blurb: "Fifteen seconds with a sketch, then describe it.",
    how: "A teammate redraws six shapes. A point per shape that lands."
  }),
  game({
    id: "wrong-hand",
    name: "Wrong-hand star",
    group: "Person",
    unit: "Judge score",
    tags: ["evening", "indoor", "creative", "silly", "all-ages"],
    blurb: "Draw a star with the other hand.",
    how: "Everyone is bad at this. The other teams' elders judge. Write a score out of 10."
  }),
  game({
    id: "name-five",
    name: "Name five",
    group: "Person",
    pick: true,
    unit: "Good answers",
    tags: ["morning", "indoor", "chill", "all-ages", "no-props", "quick"],
    blurb: "One person, one category, twenty seconds.",
    how: "Something they can see from the chair. Rotate who answers. Write the count."
  }),
  game({
    id: "sound-map",
    name: "Sound map",
    group: "Person",
    unit: "Sounds",
    tags: ["morning", "chill", "all-ages", "no-props", "indoor"],
    blurb: "Twenty seconds of quiet. List every sound.",
    how: "Birds, the fridge, the road. Write how many true sounds the team caught."
  }),
  game({
    id: "house-minute",
    name: "House minute",
    group: "Person",
    pick: true,
    unit: "Judge score",
    tags: ["evening", "creative", "all-ages", "indoor"],
    blurb: "Volunteer only. Thirty seconds of something only they can do.",
    how: "A recipe step, a chorus, a knot, four lines of a story. Elders judge the delight. Score out of 10."
  }),
  game({
    id: "keep-up",
    name: "Balloon keep-up",
    group: "Yard",
    unit: "Taps",
    tags: ["afternoon", "outdoor", "physical", "team", "silly"],
    blurb: "Three rounds. Add the taps.",
    how: "Keep one balloon off the floor. A sitting reach counts. Write the total taps."
  }),
  game({
    id: "bottle-flip",
    name: "Bottle flip",
    group: "Yard",
    pick: true,
    unit: "Landed",
    tags: ["afternoon", "indoor", "silly", "quick", "1v1"],
    blurb: "Ten flips. A bottle that stays up counts.",
    how: "A partly filled bottle. Share the ten flips. Write how many landed."
  }),
  game({
    id: "paper-plane",
    name: "Paper plane",
    group: "Yard",
    pick: true,
    unit: "Steps",
    tags: ["afternoon", "outdoor", "creative", "all-ages"],
    blurb: "Three throws. Best flight, in steps.",
    how: "One plane. Measure the best throw heel to toe. Write the steps."
  }),
  game({
    id: "coin-slide",
    name: "Coin slide",
    group: "Yard",
    unit: "Coins in",
    tags: ["evening", "indoor", "chill", "all-ages", "quick"],
    blurb: "Slide coins into a bowl.",
    how: "Three slides each. Write how many stayed in the bowl."
  }),
  game({
    id: "sandal-toss",
    name: "Sandal toss",
    group: "Yard",
    pick: true,
    unit: "Steps",
    tags: ["afternoon", "outdoor", "silly", "physical"],
    blurb: "Three throws. Furthest landing.",
    how: "One sandal. Measure the best throw in steps."
  }),
  game({
    id: "orange-pass",
    name: "Orange pass",
    group: "Yard",
    higher: false,
    unit: "Seconds",
    tags: ["afternoon", "outdoor", "silly", "physical", "team"],
    blurb: "Chin to chin. Fastest team.",
    how: "No hands, except a seated pass. Write the time in seconds. Lower is better."
  }),
  game({
    id: "mini-putt",
    name: "Mini putt",
    group: "Yard",
    higher: false,
    unit: "Taps",
    tags: ["afternoon", "indoor", "chill", "all-ages"],
    blurb: "A cup on its side. As few taps as you can.",
    how: "Add every tap. Write the total. Lower is better."
  }),
  game({
    id: "hot-potato",
    name: "Hot potato",
    group: "Talk",
    unit: "Rounds",
    tags: ["evening", "indoor", "silly", "all-ages", "team"],
    blurb: "Pass until the humming stops.",
    how: "Five stops. Write how many rounds the team still had people in."
  }),
  game({
    id: "statues",
    name: "Statues",
    group: "Talk",
    entry: "points",
    unit: "Cup points",
    tags: ["late-night", "indoor", "silly", "physical", "all-ages", "team"],
    blurb: "Dance, then freeze. Four rounds.",
    how: "Elders can judge from a chair. Type the cup points. 4 is first."
  }),
  game({
    id: "blind-taste",
    name: "Blind taste",
    group: "Mind",
    pick: true,
    unit: "Correct",
    tags: ["evening", "indoor", "chill", "all-ages", "team"],
    blurb: "Three bites, eyes closed.",
    how: "Food from this house. Write how many the team named, out of 3."
  }),
  game({
    id: "categories",
    name: "Categories",
    group: "Mind",
    unit: "Answers",
    tags: ["evening", "indoor", "chill", "all-ages", "no-props", "team"],
    blurb: "One category. One minute.",
    how: "No repeats. Write how many good answers the team gave."
  }),
  game({
    id: "who-am-i",
    name: "Who am I",
    group: "Mind",
    pick: true,
    unit: "Named",
    tags: ["evening", "indoor", "chill", "all-ages", "no-props", "team"],
    blurb: "Yes or no, then the name.",
    how: "Someone this family knows. Five turns. Write how many the team named."
  }),

  game({
    id: "crab-walk",
    name: "Crab walk",
    group: "Yard",
    pick: true,
    higher: false,
    unit: "Seconds",
    tags: ["afternoon", "outdoor", "physical", "silly", "team"],
    blurb: "Hands and feet, belly to the sky. Fastest team.",
    about: "Everyone crab-walks the short course, belly up, hands and feet on the ground. Ma, Losh, and Thatha can crab-walk three steps, or sit and clap the team in. Mahi goes with a partner beside them. If someone sits down mid-course they restart their own go. Time the last person home. Write the seconds. Lower is better.",
    how: "Short course. Seated clap-in is allowed for elders. Write the team's time. Lower wins."
  }),
  game({
    id: "flip-flop-relay",
    name: "Flip-flop relay",
    group: "Yard",
    higher: false,
    unit: "Seconds",
    tags: ["afternoon", "outdoor", "physical", "silly", "team", "quick"],
    blurb: "One pair of slops. Pass them down the line and back.",
    about: "Each team gets one pair of flip-flops. The first person puts them on, walks to the marker, walks back, and hands them to the next. Bare feet between turns. Elders walk a shorter marker. Time the team until the last person is back. Write the seconds. Lower is better.",
    how: "One pair of slops per team. Short marker for elders. Write seconds. Lower wins."
  }),
  game({
    id: "noodle-joust",
    name: "Noodle joust",
    group: "Yard",
    pick: true,
    unit: "Rounds won",
    tags: ["afternoon", "outdoor", "physical", "silly", "1v1"],
    blurb: "Pool noodles only. First to tap the other person's shoulder.",
    about: "Two people, one pool noodle each. Soft taps to the shoulder only. No faces, no swinging hard. Best of three. Sitting on a chair and jousting is allowed. Pair people of a similar reach. Write how many rounds the team won.",
    how: "Shoulder taps only. Seated is fine. Best of three. Write rounds won."
  }),
  game({
    id: "lime-roll",
    name: "Lime roll",
    group: "Yard",
    higher: false,
    unit: "Seconds",
    tags: ["afternoon", "outdoor", "physical", "all-ages", "team", "quick"],
    blurb: "Roll a lime with a cup or a spoon. Fastest clean run.",
    about: "Each person rolls a lime along a short path using only a plastic cup or a spoon. Hands may not touch the lime. If it escapes, that person starts their lime again. Elders roll a shorter path from a chair, pushing the lime along a table. Time the team. Write seconds. Lower is better.",
    how: "No hands on the lime. Table roll for elders. Write seconds. Lower wins."
  }),
  game({
    id: "towel-tail",
    name: "Towel tail",
    group: "Yard",
    unit: "Tails taken",
    tags: ["afternoon", "outdoor", "physical", "silly", "chaos", "team"],
    blurb: "Tuck a towel in your waistband. Steal the others.",
    about: "Each player tucks a towel or a scarf into the back of their waistband. On go, you try to pull other people's tails while keeping your own. When your tail is gone you sit out that round. Play three rounds of forty seconds. A team scores 1 for each tail still tucked at the whistle. Write the team's total.",
    how: "Three short rounds. Count tails still tucked. Write the total."
  }),
  game({
    id: "bucket-line",
    name: "Bucket line",
    group: "Yard",
    unit: "Cups poured",
    tags: ["afternoon", "outdoor", "physical", "team", "all-ages"],
    blurb: "Pass cups of water down the line. Count what arrives.",
    about: "A full bucket at the start, an empty one at the end, and a plastic cup each. Pass water cup to cup. No walking the cup down the line yourself. Elders can sit in the middle of the line. After two minutes, count how many full cups reached the end bucket. Write that number.",
    how: "Two minutes. Count cups that arrived. Write the number."
  }),
  game({
    id: "hopscotch",
    name: "Veranda hopscotch",
    group: "Yard",
    unit: "Clean runs",
    tags: ["morning", "afternoon", "outdoor", "physical", "all-ages", "quick"],
    blurb: "Chalk the squares. A clean hop is a point.",
    about: "Chalk a hopscotch, or tape squares on the veranda. Each person gets two tries. A clean run, no stepping on a line, counts as 1. Elders can walk the squares instead of hopping. Mahi can hop with a partner holding a hand. Write how many clean runs the team got.",
    how: "Two tries each. Walking counts for elders. Write clean runs."
  }),
  game({
    id: "shadow-freeze",
    name: "Shadow freeze",
    group: "Yard",
    unit: "Caught moving",
    higher: false,
    tags: ["afternoon", "outdoor", "physical", "silly", "all-ages", "no-props"],
    blurb: "Walk while the caller's back is turned. Freeze when they look.",
    about: "One caller from another team stands with their back to the yard, then turns without warning. Anyone still moving when they turn is caught and sits that round. Play four rounds. Count how many of your team were caught across all rounds. Write that number. Lower is better, because fewer catches wins.",
    how: "Four rounds. Write how many of your team were caught. Lower wins."
  }),
  game({
    id: "cup-carry",
    name: "Cup carry",
    group: "Yard",
    higher: false,
    unit: "Seconds",
    tags: ["afternoon", "outdoor", "physical", "team", "quick"],
    blurb: "Carry a full cup of water. Least spilled, then fastest.",
    about: "Each person carries a full plastic cup to a chair and back. Walking only. If more than a sip spills, they refill and restart their own go. Elders carry to a nearer chair. Time the team, then look at the cups. If two teams are close, the drier cups win. Write seconds. Lower is better.",
    how: "Walk a full cup there and back. Write seconds. Lower wins."
  }),
  game({
    id: "pillow-hop",
    name: "Pillow hop",
    group: "Yard",
    higher: false,
    unit: "Seconds",
    tags: ["afternoon", "outdoor", "physical", "silly", "team"],
    blurb: "A pillow between the knees. Hop the course.",
    about: "Hold a cushion or a folded towel between the knees and hop to the marker and back. If it drops, pick it up and carry on. No running with it in your hands. Elders squeeze the pillow and walk. Time the last person home. Write seconds. Lower is better.",
    how: "Pillow stays between the knees. Elders may walk. Write seconds. Lower wins."
  }),
  game({
    id: "three-legs",
    name: "Three-legged",
    group: "Yard",
    pick: true,
    higher: false,
    unit: "Seconds",
    tags: ["afternoon", "outdoor", "physical", "silly", "team"],
    blurb: "Tie two ankles. Walk the course together.",
    about: "Pair up and tie a scarf loosely around the two inside ankles. Walk to the marker and back. If you fall, stand up and carry on. Pair people of a similar height. Elders can walk a shorter line, or one partner can sit while the other walks a scarf around a chair leg as a joke lap. Time the team. Write seconds. Lower is better.",
    how: "Loose scarf, short line for elders. Write seconds. Lower wins."
  }),
  game({
    id: "spatula-race",
    name: "Spatula race",
    group: "Yard",
    pick: true,
    unit: "Landed",
    tags: ["afternoon", "indoor", "silly", "physical", "quick"],
    blurb: "Kitchen-utensil olympics. Flip a pancake of paper.",
    about: "Each person gets a spatula or a fish slice and a small paper pancake, a coaster, or a bottle cap. Flip it in the air and catch it back on the spatula. Three tries each. A catch that stays on counts as 1. Sitting is fine. Write how many the team caught.",
    how: "Three flips each. Write how many stayed on the spatula."
  }),
  game({
    id: "balloon-stomp",
    name: "Balloon stomp",
    group: "Yard",
    unit: "Balloons left",
    tags: ["afternoon", "outdoor", "physical", "silly", "chaos", "team"],
    blurb: "Balloon on the ankle. Pop the others. Keep yours.",
    about: "Tie a balloon loosely to each ankle with wool. Stomp other balloons. Protect your own. When yours pops you sit out. One round of sixty seconds. Count how many of your team's balloons are still whole. Write that number.",
    how: "Sixty seconds. Write how many of your balloons survived."
  }),
  game({
    id: "ring-toss",
    name: "Ring toss",
    group: "Yard",
    unit: "Rings on",
    tags: ["afternoon", "outdoor", "physical", "all-ages", "quick"],
    blurb: "Toss rings onto a bottle. Each ringer is a point.",
    about: "Stand a bottle or a cone a few steps away. Each person throws three rings, or three loops of tape if you have no rings. A ring that stays on counts as 1. Elders stand closer. Write the team's total.",
    how: "Three throws each. Elders step closer. Write rings that stayed on."
  }),

  game({
    id: "straight-face",
    name: "Straight face",
    group: "Talk",
    pick: true,
    unit: "Rounds won",
    tags: ["evening", "late-night", "indoor", "silly", "1v1", "no-props"],
    blurb: "Make them laugh. First smile loses.",
    about: "Two people face each other. One tries to make the other laugh with a face, a noise, or a family impression. No touching. The first smile or laugh loses the round. Best of three. Elders can play seated. Write how many rounds the team won.",
    how: "No touching. First laugh loses. Write rounds won."
  }),
  game({
    id: "accent-duel",
    name: "Accent duel",
    group: "Talk",
    pick: true,
    unit: "Judge score",
    tags: ["evening", "indoor", "silly", "creative", "all-ages"],
    blurb: "Read a shopping list in a ridiculous voice.",
    about: "Each team sends one volunteer. They read a short shopping list, bread, mango, ice, matches, in a voice the house picks: newsreader, pirate, sleepy, or a sports commentator. The other teams' elders score the commitment out of 10, not the accuracy. Write that score.",
    how: "One volunteer. Elders score the voice out of 10."
  }),
  game({
    id: "two-truths",
    name: "Two truths",
    group: "Talk",
    pick: true,
    unit: "Lies spotted",
    tags: ["evening", "indoor", "chill", "all-ages", "team", "no-props"],
    blurb: "Two true stories, one lie. The other teams guess.",
    about: "Each team tells three short stories about someone on the team. Two are true. One is invented. The other teams confer and point at the lie. A correct spot counts as 1 for the guessing team. Play until every team has told. Write how many lies your team spotted.",
    how: "Guess the lie. Write how many your team spotted."
  }),
  game({
    id: "song-snap",
    name: "Song snap",
    group: "Talk",
    unit: "Songs named",
    tags: ["evening", "late-night", "indoor", "creative", "all-ages", "team"],
    blurb: "Hum four notes. First team to name the song.",
    about: "Someone hums or taps the start of a song the house might know. No words. Teams shout the title. First correct shout counts as 1 for that team. Play ten snippets. Elders can ask for a second hum. Write how many your team named first.",
    how: "Ten hummed snippets. Write how many your team named first."
  }),
  game({
    id: "whisper-chain",
    name: "Whisper chain",
    group: "Talk",
    unit: "Words kept",
    tags: ["evening", "indoor", "silly", "all-ages", "team", "no-props"],
    blurb: "Whisper a sentence down the line. Last person says it aloud.",
    about: "The captain whispers a short sentence to the first player. They whisper it to the next, and so on. The last person says what they heard out loud. A point for each important word that survived, up to 5. Play twice and add. Write the team's total.",
    how: "Two sentences. Count words that survived, max 5 each. Write the total."
  }),
  game({
    id: "one-word-story",
    name: "One-word story",
    group: "Talk",
    unit: "Judge score",
    tags: ["evening", "indoor", "creative", "all-ages", "team", "no-props", "chill"],
    blurb: "Each person adds one word. The story has to make sense.",
    about: "Go around the team. Each person adds exactly one word to a story that starts with Once. No skipping, and no speeches. After two laps, the elders score the story out of 10 for sense and delight. Write that score.",
    how: "One word each, two laps. Elders score out of 10."
  }),
  game({
    id: "impression-hour",
    name: "Impression hour",
    group: "Talk",
    pick: true,
    unit: "Judge score",
    tags: ["late-night", "indoor", "silly", "creative", "all-ages"],
    blurb: "Do someone in this house. Kindly. The room guesses who.",
    about: "Volunteer only. One person does a fond impression of someone in the house: a walk, a laugh, a catchphrase. No cruelty. The other teams guess who it is, then the elders score the likeness and the kindness out of 10. Write that score.",
    how: "Kind impressions only. Elders score out of 10."
  }),
  game({
    id: "kind-roast",
    name: "Kind roast",
    group: "Talk",
    pick: true,
    unit: "Judge score",
    tags: ["evening", "indoor", "silly", "creative", "team"],
    blurb: "Thirty seconds of affectionate teasing. No cheap shots.",
    about: "One volunteer teases their own team for thirty seconds. It has to be fond, specific, and funny. No looks, no old hurts. The other teams' elders score the laughs and the kindness out of 10. Write that score.",
    how: "Thirty seconds, fond only. Elders score out of 10."
  }),
  game({
    id: "finish-line",
    name: "Finish the line",
    group: "Talk",
    unit: "Lines finished",
    tags: ["evening", "indoor", "creative", "all-ages", "team", "no-props", "quick"],
    blurb: "Hear half a sentence. Finish it as a team.",
    about: "Read the start of a sentence about this holiday. The team has ten seconds to finish it in a way the house accepts as funny or true. Play eight starts. A finished line the caller accepts counts as 1. Write how many the team landed.",
    how: "Eight starts, ten seconds each. Write accepted finishes."
  }),
  game({
    id: "news-desk",
    name: "News desk",
    group: "Talk",
    pick: true,
    unit: "Judge score",
    tags: ["evening", "indoor", "creative", "silly", "team"],
    blurb: "Report a tiny household event as breaking news.",
    about: "Give the team a tiny event: the ice finished, someone found a gecko, the rice stuck. They have one minute to report it as breaking news, with a reporter and a witness. Elders score the drama out of 10. Write that score.",
    how: "One minute of fake news. Elders score out of 10."
  }),
  game({
    id: "emoji-guess",
    name: "Emoji guess",
    group: "Talk",
    pick: true,
    unit: "Guessed",
    tags: ["late-night", "indoor", "creative", "quick", "team"],
    blurb: "Show three emoji. The team names the film, food, or place.",
    about: "One person types three emoji on a phone, no letters. The team guesses the film, dish, island, or family joke. Sixty seconds, as many as they can. Rotate who sets the emoji. Write how many the team guessed.",
    how: "Three emoji, no letters. Write how many the team guessed."
  }),
  game({
    id: "debate-club",
    name: "Silly debate",
    group: "Talk",
    pick: true,
    unit: "Judge score",
    tags: ["evening", "indoor", "creative", "all-ages", "team", "no-props"],
    blurb: "Defend a ridiculous motion for forty seconds.",
    about: "Draw a motion such as Breakfast should be dessert, or Sandals are formal wear. One speaker has forty seconds to defend it. The team may heckle with one cheer. Elders score the argument out of 10. Write that score.",
    how: "Forty seconds on a silly motion. Elders score out of 10."
  }),

  game({
    id: "rhyme-race",
    name: "Rhyme race",
    group: "Mind",
    unit: "Rhymes",
    tags: ["morning", "evening", "indoor", "quick", "all-ages", "no-props", "team"],
    blurb: "A word is called. Rhyme as many as you can in twenty seconds.",
    about: "Call a simple word: sea, cake, star. The team shouts rhymes. No repeats. Made-up words do not count. Twenty seconds. Play four words and add the rhymes. Write the total.",
    how: "Four words, twenty seconds each. Write the total rhymes."
  }),
  game({
    id: "alphabet-sprint",
    name: "Alphabet sprint",
    group: "Mind",
    higher: false,
    unit: "Seconds",
    tags: ["morning", "indoor", "chill", "all-ages", "no-props", "team", "quick"],
    blurb: "Go around the team. Each person says the next letter.",
    about: "The team says the alphabet, one letter per person, in order, as fast as they can. A wrong letter starts that lap again. Elders can have the list written in front of them. Time one clean lap. Write seconds. Lower is better.",
    how: "One letter each, in order. Write seconds for a clean lap. Lower wins."
  }),
  game({
    id: "i-spy",
    name: "I spy",
    group: "Mind",
    unit: "Spotted",
    tags: ["morning", "indoor", "outdoor", "chill", "all-ages", "no-props", "team"],
    blurb: "I spy with my little eye. First correct guess scores.",
    about: "Someone spies something everyone can see from where they sit. They give a colour or a first letter. The team guesses. Play eight spies, rotating who spies. A correct guess counts as 1. Write how many the team got.",
    how: "Eight spies. Write how many the team guessed."
  }),
  game({
    id: "clap-pattern",
    name: "Clap pattern",
    group: "Mind",
    unit: "Patterns copied",
    tags: ["morning", "indoor", "chill", "all-ages", "no-props", "quick"],
    blurb: "Watch a clap pattern. Copy it back.",
    about: "A caller claps a short pattern, starting with three claps and growing. The team copies it together. A clean copy counts as 1. Stop when they miss twice. Write how many patterns the team copied.",
    how: "Copy the claps. Write how many clean copies."
  }),
  game({
    id: "riddle-round",
    name: "Riddle round",
    group: "Mind",
    unit: "Solved",
    tags: ["morning", "evening", "indoor", "chill", "all-ages", "no-props", "team"],
    blurb: "Six short riddles. Confer, then answer.",
    about: "Read six short riddles. The team has twenty seconds each. A solved riddle counts as 1. Elders can ask for the riddle a second time. Write how many the team solved, out of 6.",
    how: "Six riddles. Write how many solved."
  }),
  game({
    id: "estimate-it",
    name: "Estimate it",
    group: "Mind",
    higher: false,
    pick: true,
    unit: "Off by",
    tags: ["afternoon", "indoor", "chill", "all-ages", "team"],
    blurb: "Guess a length, a count, or a time. Closest wins.",
    about: "Pick something you can check: steps across the veranda, sweets in a bowl, seconds to boil the kettle story. Each team writes one guess. Measure for real. Write how far the team's guess was. Lower is better.",
    how: "One guess, then measure. Write the gap. Lower wins."
  }),
  game({
    id: "spot-change",
    name: "Spot the change",
    group: "Mind",
    unit: "Changes found",
    tags: ["afternoon", "indoor", "chill", "all-ages", "team"],
    blurb: "Look at the tray. Close your eyes. Find what moved.",
    about: "Lay eight things on a tray. The team looks for fifteen seconds, then looks away. Change three things: swap two, hide one, turn one over. They have thirty seconds to name the changes. A found change counts as 1. Write how many they found, out of 3.",
    how: "Three changes. Write how many the team found."
  }),
  game({
    id: "map-house",
    name: "Map the house",
    group: "Mind",
    unit: "Rooms placed",
    tags: ["morning", "indoor", "creative", "all-ages", "team", "chill"],
    blurb: "Draw this house from memory. Score the rooms that land.",
    about: "No walking around. From the table, the team draws a rough map of this house: kitchen, veranda, rooms they actually use. A room in roughly the right place counts as 1. Cap the score at 8. Write how many rooms landed.",
    how: "Draw from memory. Write rooms in the right place, max 8."
  }),
  game({
    id: "hum-that",
    name: "Hum that",
    group: "Mind",
    pick: true,
    unit: "Tunes named",
    tags: ["evening", "indoor", "creative", "all-ages", "no-props", "team"],
    blurb: "One person hums. The team names the tune.",
    about: "One player hums a tune with no words. Christmas carols, ads, family songs. The team has twenty seconds. Play six tunes, rotating who hums. A correct title counts as 1. Write how many the team named.",
    how: "Six hummed tunes. Write how many named."
  }),
  game({
    id: "code-word",
    name: "Code word",
    group: "Mind",
    unit: "Cracked",
    tags: ["evening", "indoor", "chill", "team", "quick"],
    blurb: "A word with the letters shuffled. Unscramble it.",
    about: "Write a scrambled word the family knows, mango as gomna, Christmas as ssamtirhc. The team has twenty seconds. Play eight words. A crack counts as 1. Write how many the team solved.",
    how: "Eight scrambles. Write how many solved."
  }),

  game({
    id: "captain-says",
    name: "Captain says",
    group: "Lead",
    unit: "Still in",
    tags: ["morning", "afternoon", "indoor", "outdoor", "all-ages", "no-props", "team", "quick"],
    blurb: "Only move when the caller says Captain says.",
    about: "A caller gives actions. Move only if they first say Captain says. A move without those words sits you down. Elders can play seated, using hands only. Play until one team still has people, or for two minutes. Write how many of your team are still in.",
    how: "Seated hands-only is fine. Write how many of your team stayed in."
  }),
  game({
    id: "minefield",
    name: "Minefield",
    group: "Lead",
    pick: true,
    unit: "Crossed",
    tags: ["afternoon", "indoor", "outdoor", "team", "all-ages"],
    blurb: "Guide a blindfolded partner around cups on the floor.",
    about: "Scatter plastic cups as mines. One partner wears a scarf as a blindfold. The other may only use words, left, stop, small step. No touching. Each safe crossing counts as 1. Elders can walk without a blindfold if they prefer, still guided by words. Write how many of your team crossed cleanly.",
    how: "Words only. Write clean crossings."
  }),
  game({
    id: "blind-builder",
    name: "Blind builder",
    group: "Lead",
    pick: true,
    unit: "Cups stacked",
    tags: ["afternoon", "indoor", "team", "silly"],
    blurb: "One builder is blindfolded. The team talks the tower up.",
    about: "One person wears a scarf and stacks cups. The team may talk, but nobody else may touch a cup. Sixty seconds. Count the cups in the tallest standing tower. Write that number.",
    how: "Sixty seconds. Only the builder touches cups. Write the tower height."
  }),
  game({
    id: "human-bridge",
    name: "Human bridge",
    group: "Lead",
    higher: false,
    unit: "Seconds",
    tags: ["afternoon", "outdoor", "physical", "team", "creative"],
    blurb: "Get a ball across using only bodies and one cup.",
    about: "Move a ball or a lime from a start cup to a finish cup. The ball may not be thrown. People can make a ramp with arms, a lap, or a line of cups they hold. Time the team. Elders can be the finish, sitting with the cup. Write seconds. Lower is better.",
    how: "No throwing. Write seconds. Lower wins."
  }),
  game({
    id: "follow-hands",
    name: "Follow the hands",
    group: "Lead",
    unit: "Moves copied",
    tags: ["morning", "indoor", "chill", "all-ages", "no-props", "team"],
    blurb: "The leader moves. The team copies, one beat later.",
    about: "A leader makes a slow sequence of hand moves, four moves, then six, then eight. The team copies together. A clean copy counts as 1. Seated is the whole game. Write how many sequences the team copied.",
    how: "Copy the hands. Write clean sequences."
  }),
  game({
    id: "quiet-line",
    name: "Quiet line",
    group: "Lead",
    higher: false,
    unit: "Seconds",
    tags: ["afternoon", "indoor", "team", "no-props", "chill"],
    blurb: "Line up by birthday without talking.",
    about: "The team lines up from earliest birthday in the year to latest, month and day only. No talking, no phones. Pointing is allowed. Time them until they stand in an order the captain checks. Write seconds. Lower is better.",
    how: "No talking. Write seconds. Lower wins."
  }),
  game({
    id: "conductor",
    name: "Kitchen conductor",
    group: "Lead",
    pick: true,
    unit: "Judge score",
    tags: ["evening", "indoor", "creative", "silly", "team"],
    blurb: "Conduct the team as a kitchen orchestra.",
    about: "Each player gets a spoon, a cup, or their hands. One conductor leads a twenty-second piece. They can start, stop, and point for solos. Elders score the music and the following out of 10. Write that score.",
    how: "Twenty seconds of kitchen music. Elders score out of 10."
  }),
  game({
    id: "rescue-plan",
    name: "Rescue plan",
    group: "Lead",
    unit: "Judge score",
    tags: ["evening", "indoor", "creative", "team", "all-ages", "chill"],
    blurb: "Plan a silly rescue in one minute, then present it.",
    about: "The captain reads a silly problem: the pudding is on the roof, the dog has the keys. The team has one minute to plan, then thirty seconds to present the rescue. Elders score the plan out of 10. Write that score.",
    how: "One minute to plan, thirty to present. Elders score out of 10."
  }),

  game({
    id: "ten-dance",
    name: "Ten-second dance",
    group: "Person",
    pick: true,
    unit: "Judge score",
    tags: ["late-night", "indoor", "silly", "physical", "creative", "all-ages"],
    blurb: "Ten seconds of dancing. Elders score the joy.",
    about: "Volunteer or spin a name. That person dances for ten seconds to whatever is playing, or to clapping. Sitting dances count: shoulders, hands, a chair spin if it is safe. Elders score the joy out of 10, not the skill. Write the team's best score.",
    how: "Ten seconds. Seated dance counts. Elders score out of 10."
  }),
  game({
    id: "postcard-poem",
    name: "Postcard poem",
    group: "Person",
    unit: "Judge score",
    tags: ["morning", "evening", "indoor", "creative", "all-ages", "chill"],
    blurb: "Four lines about this house. Read them out.",
    about: "The team has three minutes to write four lines about this holiday. Anyone can scribe. Then someone reads it. Elders score the picture it paints out of 10. Write that score.",
    how: "Four lines, three minutes. Elders score out of 10."
  }),
  game({
    id: "whistle-tune",
    name: "Whistle tune",
    group: "Person",
    pick: true,
    unit: "Tunes named",
    tags: ["afternoon", "evening", "indoor", "creative", "all-ages", "no-props"],
    blurb: "Whistle or hum. Your team names the tune.",
    about: "One person whistles, or hums if whistling will not come. No words, no rhythm clapped as a hint. The team has twenty seconds. Play five tunes. A correct name counts as 1. Write how many the team named.",
    how: "Five tunes. Write how many named."
  }),
  game({
    id: "portrait-dash",
    name: "Portrait dash",
    group: "Person",
    pick: true,
    unit: "Judge score",
    tags: ["afternoon", "indoor", "creative", "silly", "all-ages", "quick"],
    blurb: "Thirty seconds to draw a teammate. The room guesses who.",
    about: "One artist, thirty seconds, no letters. Draw a teammate. The other teams guess who it is, then elders score the likeness out of 10, generously. Write that score.",
    how: "Thirty seconds, no letters. Elders score out of 10."
  }),
  game({
    id: "fold-off",
    name: "Fold-off",
    group: "Person",
    pick: true,
    unit: "Judge score",
    tags: ["morning", "afternoon", "indoor", "creative", "all-ages", "chill"],
    blurb: "Fold a serviette into something the house can name.",
    about: "Each team gets two paper serviettes and two minutes. Fold a boat, a hat, a bird, anything with a name. Elders score the fold out of 10. Write that score.",
    how: "Two minutes, two serviettes. Elders score out of 10."
  }),
  game({
    id: "family-walk",
    name: "Family walk",
    group: "Person",
    pick: true,
    unit: "Guessed",
    tags: ["evening", "indoor", "silly", "all-ages", "no-props"],
    blurb: "Walk like someone in the family. The room guesses who.",
    about: "One person walks across the room as someone in this family: a busy cook, a sleepy uncle, a child on a mission. Kind only. The other teams guess who. A correct guess for the walking team counts as 1 if the room got it, or the walkers score 1 if they fooled the room. Keep it simple: write how many walks the room guessed right, then the captain can flip it if you played the fooling version. Default: write how many of your walks were guessed. Higher means the likeness landed.",
    how: "Kind walks only. Write how many the room guessed. Higher wins."
  }),
  game({
    id: "hum-hero",
    name: "Hum hero",
    group: "Person",
    pick: true,
    unit: "Judge score",
    tags: ["evening", "late-night", "indoor", "creative", "all-ages", "no-props"],
    blurb: "Hum a hero theme, or invent one. Elders score the drama.",
    about: "One volunteer hums a hero entrance for ten seconds. It can be a known theme or a brand new one. Elders score the drama out of 10. Write that score.",
    how: "Ten seconds of humming. Elders score out of 10."
  }),
  game({
    id: "kitchen-band",
    name: "Kitchen band",
    group: "Person",
    unit: "Judge score",
    tags: ["evening", "late-night", "indoor", "creative", "silly", "team", "all-ages"],
    blurb: "Play a chorus on pots, cups, and spoons.",
    about: "The team has one minute to practise, then twenty seconds to play a chorus the house might recognise, using only kitchen things and hands. No phones. Elders score the tune and the togetherness out of 10. Write that score.",
    how: "Twenty seconds on pots and spoons. Elders score out of 10."
  })
];

export const groups = ["All", "Yard", "Talk", "Mind", "Lead", "Person"];

export const tagChoices = [
  "morning",
  "afternoon",
  "evening",
  "late-night",
  "silly",
  "creative",
  "physical",
  "chill",
  "chaos",
  "all-ages",
  "quick",
  "no-props",
  "team",
  "1v1",
  "indoor",
  "outdoor"
];

export const tagPresets = [
  { id: "all", label: "All" },
  { id: "silly", label: "Silly", tags: ["silly"] },
  { id: "no-props", label: "No Props", tags: ["no-props"] },
  { id: "all-ages", label: "All Ages", tags: ["all-ages"] },
  { id: "morning", label: "Morning", tags: ["morning"] },
  { id: "afternoon", label: "Afternoon", tags: ["afternoon"] },
  { id: "night", label: "Night", any: ["evening", "late-night"] },
  { id: "quick", label: "Quick", tags: ["quick"] }
];

export function players() {
  return teams.flatMap((team) => team.players.map((player) => ({ ...player, teamId: team.id, teamName: team.name })));
}

export function teamById(id) {
  return teams.find((team) => team.id === id);
}

export function gameById(id) {
  return games.find((item) => item.id === id);
}

export function gameHaystack(game) {
  return `${game.name} ${game.blurb || ""} ${game.about || ""} ${game.how || ""} ${game.group || ""} ${(game.tags || []).join(" ")}`.toLowerCase();
}

export function gameMatchesTags(game, selected = [], night = false) {
  const tags = game.tags || [];
  if (night && !tags.includes("evening") && !tags.includes("late-night")) return false;
  return selected.every((tag) => tags.includes(tag));
}
