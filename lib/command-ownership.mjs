import { createHash } from "node:crypto";
import { lstatSync, readFileSync } from "node:fs";
// The commands the installer copies into ~/.claude/commands.
export const COMMAND_FILES = [
    "continuous-improvement.md",
    "dashboard.md",
    "discipline.md",
    "harvest.md",
    "planning-with-files.md",
    "proceed-with-the-recommendation.md",
    "release-train.md",
    "seven-laws.md",
    "superpowers.md",
    "verify-install.md",
];
// Commands an earlier version copied into ~/.claude/commands and this version
// no longer ships. Install and --uninstall both remove them, because nothing
// else would: a name that leaves COMMAND_FILES is otherwise never rewritten or
// deleted. Add a name here in the commit that retires the command.
export const RETIRED_COMMAND_FILES = [
    "workspace-surface-audit.md",
    "ralph.md",
    "swarm.md",
    "learn-eval.md",
];
// ~/.claude/commands is shared with the user's own commands and other tools, so
// a file there with one of the names above is not necessarily this package's.
// The installer replaces or removes it only when its contents match a version
// this package shipped: the sha256 of the file with CRLF read as LF, so a copy
// written from a Windows checkout still matches. A command changed in a commit
// keeps its old hashes, so an upgrade still recognises the copy it replaces.
// Add the new hash in the same commit; the command-ownership test prints it.
export const SHIPPED_COMMAND_HASHES = {
    "continuous-improvement.md": [
        "bd8c162f9299cec40a40e8b70b417957a56db1008585de6456fd53c8dabd5499",
        "173facefdb8c7d9e935267b137b84fa5af1446b0883e9a09ea8372ad02fa257a",
        "4638fda427a8348670df613ac74cde8dd43b193bba907b3fd52fb2678726489d",
        "8a529f67315a072b6f511a66d3f1bd0e8265eea6e99ab117a6cbe2951268be27",
        "0060851199dfe468a80487360c595b4e186a815493f566484eab316d602199a8",
        "7fc1732f9136354c23b59352718e2e09b7d90fded035deb35dc11a4d85e593ac",
        "e43100e4a8fb57f6ccb6a469a4172398635b4a53b7755356482fb2e82270bcc6",
        "777c9f853ba6a1b4dbcd46ce27c4ed8da063e58c032a92ef817a1f03125fbfcf",
        "5304750ee250af7a1e1fc7eb30700c60f6fcc3ebbc410cf9df53aacfff9e9871",
    ],
    "dashboard.md": [
        "5410aca43fc0b58b74b73593a919970859a082c35e373f9805c133b6f806e146",
        "742b19dd5914f80d2766da53c39cd4267c04c5b812c28620dfaa376bb64889fb",
        "286cdd1021805de17b45d7bd25d9efda2eac0b69e2b647e1eae5588729560198",
    ],
    "discipline.md": [
        "34b1b9c51da8836534d24e599369b14b8ac9fc5f647157107b92fbc6a0838482",
        "1caea6cb725adb45138b4574e866a44ebbc5c965b399d8b6e4b0e3922f7908d3",
        "7d8037ae75e1ba9fe139bc7cdbe2ca11ae4c987650fd11bee41a264d09eb1151",
        "cde50dfccc606e26bbddb5e5693e5db8f4d1516e4ae68df3bef8ae1573fd4c7d",
        "cc7174fb1bf54d529b7baca139a8efff09c4d9bd5eca2538f5538b1b7408d4dd",
        "212344feae819502cc01d401ee9c1b2e9be4b1f98e7058fb039697115bbc3cf6",
        "90e0c771e9c2186cc371940c6be1d40d6d12d094b9bc1afba9822e27bf1fc26a",
    ],
    "harvest.md": [
        "7dda6d76e50a1a6dbf5a9a320bfef1f347a8093566d98e2635df2827122b2b55",
        "ffce35e3a1323ab37ac21b1f6ed7fdb2b41da803f97ce0277ccf134a1bf8d0c2",
        "592f5d9ae06c9377a3afa862903c9ba8af3f4957db769b94f7f9a2ecc36447a8",
        "eec5bb708d0265c9b4c2aa1135b101131c7e3b4fb8ea70977df163f260164231",
        "e958e705feba1d5e909e5550dc795614844a90b6903b86a801df293376f9bced",
    ],
    "planning-with-files.md": [
        "cadcd39e07d9845347522690779e7342810e2c7bda905c549c40d2d743399165",
        "6438e9b5bdb6be906e9b42b67c1fb02bee752cc1a4de44e0f50f22881a90f8ed",
    ],
    "proceed-with-the-recommendation.md": [
        "85c43a9c2abf12a149e771fc6fcc75c72fe8cf5c29ab216ce3107197b3e7c206",
        "7c8f7a119adc575e15138df1c4f57d43993ce3cda3d3bcdd456901db1f57b380",
        "f9e0a24f51233a896bdbc08cc5bd0bbdf6862ebdcf9da8fb19f383444b4dbd27",
        "ba4835c6ff7b6ff149ce887fa5a14c14064fac74659fc442c2e19f0b2de40026",
        "2956c914204f4d7c7182e0a09cdcb1fd3f1926252d7b7842edd530ec967a705d",
        "f66c7ac2f7f5b152df3eedd3f2587dd2522ce0ddf159073c67691a85bb0da8e4",
        "26588be48924b65afc821f82da691b104aba3b16f431168e721b0806160a5e7f",
        "403ce9c5113a8a53f7d81930a0786b317418d18fb3f26509f515c246312a2b37",
        "2e9ece63322cff37a3263854fd2fd175d63215870acf626e40d5d8886dede6c0",
        "20c9eeace4134723833e119250b4dbf76caa5cd3bab71650f84a37ec5b33a635",
        "2c445a95e41489b254787183b78db6fa94aaad14aa559adb3c25825fe64e8f00",
    ],
    "release-train.md": [
        "adb8aeb82cdbe01c64db78287a941a33472448be7fe2ba0b76f43d06e2908179",
        "e0d87dddbd855701a3aeaa1359c8f5712fa06fa86c44f03e2e9edf9e1ff593c6",
        "160f391be4529e3ad724b553b4dafcf85f356bcab5a34dae69b48575df85c166",
    ],
    "seven-laws.md": [
        "552225e0ba924bb48984c610d33a3700afc517845457beb69b8f73acaa7ef3c5",
        "581cc9a2da829e1016a66945fe611b541d88330ab94eaafece911944d6376f58",
        "0e3e37827f6ae4326943dc89858fffe9e3cb437117da5b299b15cf21d993b3c9",
    ],
    "superpowers.md": [
        "8c1a83bd3ae4a826cfe35afc8a02592a1352186011570cbad1016facc7297145",
        "fa4f46d59d6d7898a5902d652befbcc7caf8dc3b6ac34ac7337835532f7b13a8",
        "1b8c10d64a719d357d42ac0eeafa9009dcccab317f1e4b6e92bf101948d595e8",
        "02020e5cbd1a199af7db6c6239fe04bfec27254b87deaccaa438825c35b65432",
        "0d885d31a52b7ab40d5786d726d2c5ffad269e59522c6c8929fb2090a37aa321",
        "c7f7f93f18d891153470c69349537489987d634d09eba7da1597d96fd725c35c",
        "3298b9d40f2685dd53e220caa55b1838f227a6ba7cc0d1338bcb7ba5bc93fafa",
        "a08cd3f267b07767d79ea5b8ebf0d46720ae89a660a420c8f9837687f893e1f4",
        "023c03b93ee9901de70c6e9183eef4b1e053f2c008d9785fdbf7d78755988a40",
        "1e415c32725a2b5494b855c0f12b6987291e04a050febd82537c5e9184cb0414",
        "12485c1b213ca738b0fc69720485f80e15b226570921f65444baaae35fb3b67a",
        "e50b2416efd2311628e77fbb5244dfda411a6ae5f93811ccd0c9f28fdcb413f2",
        "ae7db98e93ceb10b7fcc252c4f780d58f6a29ad9831a9549b40b44cae7d7e41c",
        "5f90b8cf569cac61ed223bb14ca4e9a8f463572265fc95b854fad81f48956cf4",
    ],
    "verify-install.md": [
        "8b3e530e75a2f45453511a5362c69301975a9cd867636374ddef638beb24f02b",
        "4517a550261020c877c6e4a993f105f85da3ea57a33ac04bbb9cca11ac644611",
        "432301478b69e9439207ea299d1dfb158167f836a55015ae3ebf7378a965edd5",
        "eed9de7122586d5002e9233d6069da23605dc22825fdf865850176d1f9146ddd",
        "05bc793492ddbdac99b029060c06cc82b5ca6d8d2a2c883e0500bc41c6437849",
        "de2b672fc6116df52545b3c1ad1bddb31d233e8da409bc71b2e5a611b2f9f911",
        "281632805380a5102ec2c829a08f3dfe331385637c4f88f59a056e4f587d56b5",
        "5043e77b5a1c07c419ede9f5de05a4ea5958344cec405891131a9b3c248d1a71",
    ],
    "workspace-surface-audit.md": [
        "f699c232af3afc5b4d1f1f9445e5636c7f85569d5c2976a4d45606e80c45a7ac",
        "efbb7aa5cec05b15ebadef9d7d452538d69c00e00219a3487a275d898b0810b8",
        "a499954c0c75ad3f8b06f2ba266b0ea1bc8c5ce38c985c93bb552d0129f52c73",
    ],
    "ralph.md": [
        "aa44bc40dee4585c0961dce05b85e4e0f00c14d11a0562d40460dc131a13b937",
        "9e9f438b789433f8bafde51ed0c8d6e0885ef7184ced812522ff63bd58a7aabc",
        "02596baabe7c2c2257f4d5ad1d52be51605f71daf9c86017812659d2d4cc9cf3",
    ],
    "swarm.md": [
        "3d393195c0074097700652508e35fa77716e66e12fa173f6f7c138da97cd0428",
        "c93ded2dada9062e2d4d20c8f0cb6b7a09e0b8a1296cecd94544fa64475beb28",
    ],
    "learn-eval.md": [
        "bf55643addb14d0c26a801779b0bc38fe9d31a7ff6bdca7017b1a7894b3f8f1e",
        "62284005edcdfa20e8b43e28341c37bb9dcc2af18548b1161d5130ab1f56b7c0",
    ],
};
export function commandContentHash(text) {
    return createHash("sha256").update(text.replace(/\r\n/g, "\n"), "utf8").digest("hex");
}
// True when the file at path is a copy of the named command that this package
// shipped: one of its recorded versions, or the copy at sourcePath when given.
// A link, a directory or an unreadable file is never the package's.
export function isPackageCommand(name, path, sourcePath) {
    try {
        if (!lstatSync(path).isFile())
            return false;
        const hash = commandContentHash(readFileSync(path, "utf8"));
        if (SHIPPED_COMMAND_HASHES[name]?.includes(hash))
            return true;
        return sourcePath !== undefined && commandContentHash(readFileSync(sourcePath, "utf8")) === hash;
    }
    catch {
        return false;
    }
}
