# User guide

## Introduction

The library covers English-language computer science papers from OpenAlex published between 2018 and 2025. You can explore a research question, look up a reference or follow an author's work. If you are running the project locally, open the [search page](http://localhost:3000).

## Finding papers and authors

Use **Explore** to search by topic or browse the most cited papers and authors. If you know part of a title or a name, use **Search specific**.

### Searching by topic

Open **Explore → Similarity searching**, enter `robotics` in **Query** and select **Search**. The search considers the meaning of titles and abstracts, so it can also find papers that use the term *drones* or *visuomotor*. Specify years from and to, then select **Search** again. The range includes both years.

**Best matches only** hides weaker matches by default. Clear it to see up to 100 results, with 20 per page. Use **Next** and **Prev** to move between pages. To refine the order, select **Use AI reranker** and run the search again. Reranking takes longer because a second model compares each shortlisted paper with your question.

### Paper details and similar papers

Each result lists the title, authors, publication year and citation count where available. Select **Show more** to read the abstract in the results list. Select the title to open the paper in a new tab. When available, **DOI-link** takes you to the publication page. **PDF** links to the full text on an external site. Depending on that site and your browser settings, the file may open in a tab or download directly.

Once you find a useful paper, look under **Similar papers**. You can specify how many you would like to see, ranging from 5 to 100. Select an author's name to explore their other works.

### Searching by title or author

To look up a reference, open **Search specific** and start typing the title into **Paper title**. Choose a paper from the suggestions. The **Similar results** field lets you request between 5 and 100 related papers.

To find an author, expand **Authors** and start typing any part of their name. Select a name to see their publications in the library.

### Most cited papers and authors

Open **Explore → Popular papers**, choose a publication year range and select **Search**. In **Popular authors**, the library adds up citations to each author's papers published within the selected years. For example, a range of 2022–2025 counts citations to papers published during those four years. Use **Min citations** to filter the displayed list.

## Empty results and connection errors

Check that the year range overlaps 2018–2025. Try widening it or describing your topic in different words. If you see **Cannot reach the API server**, check that the [local API is running](setup-guide.md#start-the-application).

[Functional and non-functional requirements](functional-and-non-functional-requirements.md#functional-requirements)
