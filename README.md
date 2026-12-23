# Nexus Wallet Interface

![GitHub package.json version](https://img.shields.io/github/package-json/v/Nexusoft/NexusInterface) [![Crowdin](https://badges.crowdin.net/nexus-interface/localized.svg)](https://crowdin.com/project/nexus-interface)

This is an Electron and React based interface to Nexus. It is an example of what can comprise the 6th and 7th layers of the Nexus software stack, which are the Logical and Interface layers respectively.

If you would like to learn more about Nexus we encourage you to visit the [Nexus Website.](https://nexus.io/)

## Develop your modules for Nexus Wallet

See [Developer's Guide to Nexus Wallet Module](docs/Modules).

## Help translating Nexus Wallet

See [Translation Guide](docs/Translation.md).

## Build and Dev-server Instructions

Install Node.js matching `^22.18.0 || >=24.11.0` and npm 11 or higher. Clone this repository, cd into NexusInterface, run `npm install`, then `npm run dev` to launch the development app. `npm start` is an alias for this development workflow.

To run locally without the development server, run `npm run build` followed by `npm run start-prod`. The build includes the wallet and keyboard HTML entry files. This is an Electron desktop application; opening its HTML in a browser or serving it with a regular web server is not supported.

On Linux, run `npm run package-linux` to build the installers in `release`.

After building, `npm run test:startup` checks the output files and launches hidden Electron windows with disposable profiles to verify both initial setup and the wallet interface render. Linux requires a graphical session (or Xvfb) for this test. Renderer JavaScript minification is disabled because the current minimizer produces a blank React root; production mode and tree shaking remain enabled.

To test a production build run `npm run package` and navigate to the _release_ directory in the root of the project and install as you would any other program.

Or use the _BuildStandalone-{platform}.sh_ files that include cleaning out old builds.

## License

Nexus is released under the terms of the MIT license. See [COPYING](COPYING.MD) for more
information or see https://opensource.org/licenses/MIT.

## Contributing

If you would like to contribute as always submit a pull request. This library development is expected to be on-going.
