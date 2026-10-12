---
series: "CS 371p Fall 2026: Enoch Zhu"
title: "week 7"
date: 2026-10-11
headshot: /notes/headshot.jpg
description: "week 7 blog post for CS 371p"
draft: false
---

<script>
	import Repo from "$lib/components/Repo.svelte";
</script>

<!--

Covered this week:
- Problem #5: Guess the Number
- Paper #7: Liskov Substitution
- Arrays1.cpp
- member initialization list
- allocators

Which concept from this week surprised you, challenged you, or finally "clicked"?

What did the collaborative quizzes (and the in-class exercise, if we had one) show you about what you understand and what you still need to work on?

Did a teammate explain something in a way that changed your thinking?

What did this week's paper make you think about how software gets built in the real world?

Did a classmate's annotation on Perusall change how you read it?

How did you attack the Kattis problem?

Where did you get stuck, and what got you unstuck?

Did a moment of discovery, frustration, or teamwork stand out this week?

-->

## this week
The concept that finally clicked for me this week was how assignment works with classes. If I create two objects with `A x;` and `A b;` and then write `b = x;`, it uses `A`'s copy assignment operator, since `b` already exists. If I had written `A b = x;` instead, it would use the copy constructor, even though there's still an `=` in it. After going over the functions the compiler gives every class for free (the default constructor, copy constructor, copy assignment operator, and destructor), it finally made sense why the same `=` can mean two different things.

As for the collaborative quizzes, sometimes I get a question entirely wrong because I understood something very differently from how it actually works. Luckily, my friends are there to correct me, and talking through it with them usually shows me exactly where my understanding went off.

Honestly, I don't think this week's paper on the Liskov Substitution Principle showed me much about how software gets built in the real world, since I haven't looked at many large codebases or how their object oriented design is structured. The square and rectangle example was still interesting though. In the real world, a square being a rectangle is a mathematical fact that never changes, but in code a `Rectangle` can change, like setting its width without changing its height, which a `Square` can't do without breaking. My classmates' annotations on Perusall were also really useful, since they often explained the highlighted sentences and paragraphs in a way that was easier to understand.

For Problem #5: Guess the Number, I just worked through it step by step and debugged until it worked. It's basically a binary search, where you keep guessing the middle of the range and cut it in half depending on whether the answer is higher or lower. The part where I got stuck was an off-by-one error. When the answer was higher, my range still included the number I had just guessed, so I had to add a `+ 1` when moving the lower bound up to skip over it.

## pick of the week

<Repo url="https://github.com/feschber/lan-mouse"/>
My pick this week is an open source tool that lets you share your mouse and keyboard between two different systems. For example, I can control my MacBook and my Linux Desktop seamlessly as if the monitors are connected, but the entire connection is over WiFi. It supports macOS, Windows, and Linux so you can really control multiple devices without a real KVM switch. Super convenient, highly recommended if you have a setup like me and don't want to constantly move things around just to control one system at a time.
