CityWorld — world settings example
==================================

This folder is rewritten whenever CityWorld updates. Copy it; don't edit it here.

Every setting, what it does and its range:
  https://github.com/Sablednah/CityWorld-ReForged/wiki/Configuring-CityWorld
New to datapacks:
  https://github.com/Sablednah/CityWorld-ReForged/wiki/Beginners-Guide-to-Datapacks

WHICH FILE
----------
data/cityworld/cityworld/world_settings/ holds the settings CityWorld ships, every field written out.
Each world type reads one of them:

  modern.json       the CityWorld world type (Modern), and the /cityworld dimension
  apocalypse.json   CityWorld: Apocalypse
  default.json      every other CityWorld world type (Classic, Metro, Sparse, Nature, ...)

TO USE IT
---------
  1. Copy this whole folder into your world:  <world>/datapacks/my-cityworld-settings/
     (a server: world/datapacks/, next to level.dat)
  2. Keep the file for your world type, delete the other two, and edit it.
  3. Create the world with the pack in place — or restart the world (or the server) after adding it.
     /reload does not apply world settings.

Only NEW chunks change: land already generated never regenerates.

Your file REPLACES the shipped entry; it does not merge with it. A field you delete takes the
built-in default from the wiki page, not this file's value — so edit values rather than removing
lines.

A world made with the Customize screen keeps its settings inside the world, so a settings pack never
changes it. To move such a world's settings to a server, run /cityexport <name> in it.
