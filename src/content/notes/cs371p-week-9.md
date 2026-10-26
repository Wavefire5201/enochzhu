---
series: "CS 371p Fall 2026: Enoch Zhu"
title: "week 9"
date: 2026-10-25
headshot: /notes/headshot.jpg
description: "week 9 blog post for CS 371p"
draft: false
---

<script>
	import Repo from "$lib/components/Repo.svelte";
</script>

<!--

Covered this week:
- Exercise #6: Vector1
- Paper #9: Dependency Inversion
- Project #3: Allocator
- Initializations.cpp
- InitializerList.cpp
- FunctionOverloading.cpp
- Move.cpp

Which concept from this week surprised you, challenged you, or finally "clicked"?

What did the collaborative quizzes (and the in-class exercise, if we had one) show you about what you understand and what you still need to work on?

Did a teammate explain something in a way that changed your thinking?

What did this week's paper make you think about how software gets built in the real world?

Did a classmate's annotation on Perusall change how you read it?

Tell me about working with the AI.
- The design conversation. What was it like producing DESIGN.md and CRITERIA.md with an AI? Where did it sharpen your thinking, and where did you have to push back, correct it, or overrule it?
- The generated code. How closely did the code match your design? When it didn't, was the gap in the design, in the AI, or in how you asked?
- The generated tests. Did the tests built from your design and criteria catch anything real? Did they miss anything you expected them to catch?
- Looking back. How much of the finished project feels like yours? What did you learn by working this way, and what do you think you would have learned by writing it all yourself?

Did a moment of discovery, frustration, or teamwork stand out this week?

Pick of the week / tip of the week: an article, tool, service, website, or game.

Requirements: 350+ words, headshot (frontmatter), post URL to Ed, PDF to Canvas,
read + reply to the previous student's post.

-->

## this week
Something really interesting this week was function overloading with r-value references. I didn't know you could write a function that takes an `int&&`, which only accepts r-values, so passing in a normal variable won't even compile. Overloading it next to `int&` and `const int&` lets the compiler pick a different function depending on what you pass in, which is also how move constructors get called instead of copy constructors.

I also learned more about initializer lists and how some of these classes are implemented underneath. The difference between `std::vector<int> x(2)` and `std::vector<int> x{2}` confused me at first, but it makes sense that `{}` is a list of items while `()` is more like the arguments, or the count of items for vectors at least.

The paper this week on the Dependency Inversion Principle was about making high level code depend on abstractions instead of low level details, so you can swap out the details without touching the code that matters. I can see why that's important in larger codebases where things change all the time.

## working with the AI
For Project #3: Allocator, I worked with Claude Code to write DESIGN.md and CRITERIA.md before any code. I was surprised by how good the model was at inferring what I wanted and getting the design right. It even caught an ambiguity in the problem statement about how leftover space is measured, which we then confirmed on HackerRank.

There were still times I had to step in. When HackerRank wouldn't compile, I had to tell it the newest option was C++20, not C++23. I also told it to reference my previous projects for the README.

Testing is where it really shined. It kept testing until everything was correct, even making broken versions of the allocator on purpose to check that the tests catch them, and adding more tests when they didn't.

## pick of the week

<Repo url="https://github.com/Dokploy/dokploy"/>
Dokploy is an open source, self hostable alternative to Vercel, Netlify, and Heroku. I've been using it to host some of my projects, like a custom backend and websites, with just a docker compose file.
