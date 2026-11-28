const question = (category, prompt, answer, explanation, options = [], aliases = []) =>
  ({ category, prompt, answer, explanation, options, aliases });

export const demo = {
  id: 'demo',
  title: 'The Starter Edition',
  questions: [
    question('Australia', 'What is the capital city of Australia?', 'Canberra', 'Canberra was chosen as the capital site in 1908 after years of rivalry between Sydney and Melbourne.', ['Sydney', 'Canberra', 'Melbourne', 'Perth']),
    question('Science', 'Which planet is known as the Red Planet?', 'Mars', 'Iron-rich minerals in Martian soil oxidise, giving the planet its distinctive rusty colour.', ['Venus', 'Mercury', 'Jupiter', 'Mars']),
    question('Food', 'Which fruit is the main ingredient in guacamole?', 'Avocado', 'Guacamole takes its name from a Nahuatl word combining avocado and sauce.', ['Avocado', 'Lime', 'Mango', 'Tomato']),
    question('Film', 'What kind of fish is Nemo in Finding Nemo?', 'Clownfish', 'Clownfish can live among the stinging tentacles of sea anemones, where they find shelter from predators.', ['Blue tang', 'Pufferfish', 'Clownfish', 'Goldfish']),
    question('Sport', 'At which Grand Slam tournament is the main court called Centre Court?', 'Wimbledon', 'Wimbledon’s current Centre Court opened in 1922 and gained a retractable roof in 2009.', ['US Open', 'Wimbledon', 'Australian Open', 'French Open']),
    question('Literature', 'Who wrote the novel Frankenstein?', 'Mary Shelley', 'Shelley began the story during a summer near Lake Geneva, when a group of friends challenged each other to write ghost stories.', [], ['Shelley', 'Mary Wollstonecraft Shelley']),
    question('Geography', 'Which of these countries borders both the Caspian Sea and the Persian Gulf?', 'Iran', 'Iran spans the Alborz mountains along the Caspian coast and the shores of the Persian Gulf to the south.', ['Iraq', 'Turkey', 'Iran', 'Georgia']),
    question('Music', 'Which band recorded the 1975 single Bohemian Rhapsody?', 'Queen', 'The recording layers dozens of vocal overdubs to create the song’s operatic section.', [], ['The band Queen']),
    question('Mythology', 'In Greek mythology, who flew too close to the sun?', 'Icarus', 'In the myth, wax held the feathers of Icarus’s wings together. The sun’s heat melted it.', ['Daedalus', 'Orpheus', 'Perseus', 'Icarus']),
    question('Australia', 'What is the name of the strait between mainland Australia and Tasmania?', 'Bass Strait', 'The strait is named for George Bass, who sailed around Tasmania with Matthew Flinders in 1798–99.', [], ['The Bass Strait']),
    question('History', 'What 1648 settlement ended the Thirty Years’ War?', 'Peace of Westphalia', 'Treaties negotiated in Münster and Osnabrück brought the war to an end.', ['Treaty of Utrecht', 'Peace of Augsburg', 'Peace of Westphalia', 'Treaty of Tordesillas'], ['Westphalia', 'Treaty of Westphalia']),
    question('Science', 'Which element has atomic number 74?', 'Tungsten', 'Tungsten’s symbol, W, comes from its alternate name wolfram.', ['Tungsten', 'Tantalum', 'Rhenium', 'Molybdenum'], ['Wolfram', 'W']),
    question('Culture', 'What is the Japanese craft of repairing broken pottery with lacquer dusted with gold called?', 'Kintsugi', 'The gold traces the cracks, making the repair a visible part of the object’s history.', ['Sashiko', 'Ikebana', 'Makizushi', 'Kintsugi'], ['Kintsukuroi']),
    question('Literature', 'Who wrote The Master and Margarita?', 'Mikhail Bulgakov', 'Bulgakov worked on the novel for years. A censored version appeared in print more than two decades after his death.', ['Boris Pasternak', 'Mikhail Bulgakov', 'Vladimir Nabokov', 'Ivan Turgenev'], ['Bulgakov', 'Mikhail Afanasyevich Bulgakov']),
    question('Geography', 'Which African lake is the second deepest lake in the world?', 'Lake Tanganyika', 'Tanganyika is shared by Burundi, the Democratic Republic of the Congo, Tanzania and Zambia.', ['Lake Malawi', 'Lake Tanganyika', 'Lake Victoria', 'Lake Turkana'], ['Tanganyika'])
  ],
  final: {
    answer: 'Katherine Johnson',
    aliases: ['Johnson', 'Katherine Coleman', 'Creola Katherine Johnson', 'Creola Katherine Coleman', 'Katherine Goble'],
    birthDate: '26 August 1918',
    birthplace: 'White Sulphur Springs, West Virginia, USA',
    clues: [
      'I was born on 26 August 1918 in White Sulphur Springs, West Virginia, USA.',
      'I graduated from West Virginia State College at the age of 18 and went on to teach mathematics.',
      'I joined the West Area Computing unit at what would become NASA’s Langley Research Center.',
      'John Glenn asked me to personally verify the computer’s orbital calculations before his 1962 flight.',
      'Taraji P. Henson portrayed me as a NASA mathematician in the film Hidden Figures.'
    ],
    explanation: 'Katherine Johnson calculated trajectories for early US space missions. She received the Presidential Medal of Freedom in 2015.'
  }
};
