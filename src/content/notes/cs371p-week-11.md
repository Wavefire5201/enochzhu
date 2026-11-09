---
series: "CS 371p Fall 2026: Enoch Zhu"
title: "week 11"
date: 2026-11-08
headshot: /notes/headshot.jpg
description: "week 11 blog post for CS 371p"
draft: false
---

<script>
	import Repo from "$lib/components/Repo.svelte";
</script>

<!--
Requirements:

Post the URL to Ed Discussion.

Submit a PDF of the blog entry to Canvas.

The blog entry must have at least 350 words and display a high-quality headshot.

The following is what we covered this week:

Exercise #8: Stack

Exercise #9: Shapes1

Paper #11: More Getters and Setters

Problem #8: Knapsack

inheritance

method overriding

Which concept from this week surprised you, challenged you, or finally "clicked"?

What did the collaborative quizzes (and the in-class exercise, if we had one) show you about what you understand and what you still need to work on?

Did a teammate explain something in a way that changed your thinking?

What did this week's paper make you think about how software gets built in the real world?

Did a classmate's annotation on Perusall change how you read it?

How did you attack the Kattis problem?

Where did you get stuck, and what got you unstuck?

Did a moment of discovery, frustration, or teamwork stand out this week?

You don't need to answer every question.

Pick the ones where you have something to say, and be specific: one concrete moment tells me more than a general impression.

This blog is for you: a way to connect the dots, reflect on how you learn, and see your growth over time.

It's only a completion grade and there are 7 drops, but many students find it an excellent record to look back on for interviews, portfolios, or simply for insight into their journey as software engineers.

As working with AI becomes part of the job, a week-by-week account of how your own approach evolved may be the most valuable part of that record.

Finally, please suggest a pick-of-the-week or tip-of-the-week: something you've discovered that is relevant to software engineering, for example, an article, a tool, a service, a website, and maybe even a game.

Please read the blog entry of the student who preceded you (unless you're the first). Then, reply to their post about what you learned from reading it.

-->

## this week
This week we finished up the stack exercise, where we built our own version of `std::stack` that wraps around another container like a `deque`, `vector`, or `list`. After that we moved on to the Shapes exercise, which introduced inheritance with a `Shape` class and a `Circle` class that extends it, and then method overriding on Friday.

I found inheritance and method overriding really interesting, especially how constructing a child class works. When you make a `Circle`, it doesn't set the x and y itself, it passes them up to the `Shape` constructor in the initializer list and then only sets its own radius. The same thing happens with the operators, where the `Circle` version of `==` or `<<` just casts itself to a `Shape` to reuse the parent's version and then handles the radius on top. It makes sense that the child is basically the parent with some more stuff added on.

What surprised me was how much can go wrong when you use a parent pointer to point at a child. Calling `area()` through a `Shape*` still gave back 0 even though the object was really a `Circle`, since it goes off the type of the pointer and not the actual object, and deleting it through that pointer is undefined. Putting a `Circle` into an array of `Shape` also just cuts off the radius.

Method overriding also had a catch I didn't expect. If the child class defines a function with the same name as one in the parent, it hides all of the parent's versions, even if the parameters are different. So calling `g(2)` on the child won't compile if the child only has a `g` that takes a string. You have to either call `A::g` directly or add `using A::g;` to bring the parent's versions back.


## pick of the week

<Repo url="https://github.com/Automattic/harper"/>

Harper is a free and open source grammar checker, a great alternative to **Grammarly**. It's free, works offline, and extremely fast taking just 10ms for suggestions. I often see people with the Grammarly extension or app and that's concerning because Grammarly can get access to every input field you type in including the ones that you didn't intend for it to have access. Even if their terms of service or privacy policy promises they're not doing anything with your data, you'd never know.
