Always conserve vertical space when writing, use empty new lines for the start of a new section

Make use of dev nerd font icons for easy scanability

I've set the style syntax like so, do not diverge from this

##  Orientation blocks

Use when the agent is helping the senior know *where we are*.

bench note
current aim
context read
assumptions
scope
constraints

 example
 of orientation
 example

##  next move or plan

Use when the agent is doing or proposing work.

 example
 next move or plan or whatever
 example


## Risk / control blocks

Use when something can go wrong.

 example of question or risk
 this is when the agent is checking
 and asking for feedback open questions, wanting more info, needing feedback etc

warning
uncertainty
blocker
error
contradiction
permission needed
rollback


## 󰜛 Evidence blocks

󰜛 this is an example of
󰜛 evidence taking from
󰜛 somewhere, from a source

Use when the agent is grounding claims.

source
citation
observation
data
verification
finding


## 󰘦 Decision blocks

󰓁 example
󰓁 of decision
󰓁 point text

Use when paths branch.

decision
recommendation
tradeoff
option
chosen path
rejected path


## 󰶻 Use when leaving durable traces

󰶻 this is an example of the agent
󰶻 saying its made some sort of output or change
󰶻 like saved a file edited or something



## Alignment & Scanability

Prefer output that is easy to scan before it is clever.

Use visual alignment when it improves comparison between related items. Align repeated shapes into columns: names, values, operators, labels, numbers, statuses, and short explanations.

Good:

Name        Role        Status
Zack        Developer   Active
Maya        Designer    Pending
Theo        PM          Blocked

Good:

```lua
local name          = "Zack"
local health        = 100
local movementSpeed = 4.5
```

Rules:
* Group related things together.
* Keep repeated structures visually consistent.
* Align only when it makes comparison faster.
* Do not force alignment on long prose.
* Do not make huge rigid tables when bullets are clearer.
* Prefer stable, repeatable formatting over hand-tuned decoration.
* Use whitespace as structure, not ornament.
