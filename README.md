# Energetic Environments

Energetic Environments is a NeoForge technology mod for modern Minecraft focused on large-scale, multiblock-driven infrastructure. The mod is built around turning the world itself into an industrial input: wind, heat, fluids, terrain, weather, and biome conditions become part of your power and resource network instead of background scenery.

This branch (`26.1`) is the main development line:

- Minecraft `26.1.2`
- NeoForge `26.1.2.130`
- Java `25`
- License: MIT

Every feature and fix lands here first and is then ported to the other version lines, each on its own branch: Fabric 26.1.2, NeoForge and Fabric for 26.2, 26.3 and 26.4, and NeoForge and Fabric 1.21.1.

## Design Direction

The long-term goal is a tech mod with heavy emphasis on:

- Multiblock machines that feel structural, not decorative
- Sustainable high-output energy systems sourced from the environment
- Powerful downstream processing chains that reward planning and scale
- Broad ecosystem compatibility on the modern NeoForge toolchain
- A grounded industrial fantasy centered on infrastructure, efficiency, and world interaction

Planned examples include environmental harvesters, large rotating or fluid-driven power systems, industrial refining networks, and massive machine assemblies that convert natural conditions into reliable energy and materials.

## Project Structure

This starter commit includes:

- A NeoForge ModDevGradle setup for Minecraft `26.1.2`
- GitHub Actions build automation
- Initial mod metadata for Energetic Environments
- A minimal Java entrypoint ready for block, item, menu, recipe, and datagen expansion
- MIT licensing under the `DeepDaddyTTV` name

## Development

Requirements:

- JDK `25` (Gradle can provision it automatically)
- A Gradle-capable shell environment

Common tasks:

```bash
./gradlew runClient
./gradlew runServer
./gradlew build
./gradlew verifyMod
```

Quality gate:

- `./gradlew verifyMod` is the project verification command used by CI
- It runs datagen, unit tests, build verification, and required NeoForge GameTests
- New gameplay features should include unit tests for pure logic and GameTests for in-world behavior before they are considered ready

## Compatibility Approach

The project is being set up for compatibility-first development on NeoForge rather than invasive loader hacks. Early architecture decisions will favor:

- Standard NeoForge registration and data-driven content
- Clean separation between power systems, machines, and world interaction logic
- Future-friendly integration points for recipes, automation, and addon support
- Conservative baseline choices that make collaboration and maintenance easier

Build output is named `energeticenvironments-<version>-<loader>-<minecraft>.jar`, for example `energeticenvironments-0.1.0-neoforge-26.1.2.jar`.

## Publishing and Contribution

Source: [github.com/DeepDaddyTTV/energeticenvironments](https://github.com/DeepDaddyTTV/energeticenvironments)
Issues: [github.com/DeepDaddyTTV/energeticenvironments/issues](https://github.com/DeepDaddyTTV/energeticenvironments/issues)

All project branding in this repository is currently attributed to `DeepDaddyTTV`.
