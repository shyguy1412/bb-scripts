import { postMessage } from '/Resources/Functions2.js';

export class Cracker {
    #previousLogsAmount = 0;
    #hasAttemptedPasswordRecently = true;
    #lastPasswordAttempted = 'None';
    #lastRealPasswordAttempted = 'None';
    #realPasswordAttempts = 0;
    /**
     * @param {NS} ns
     * @param {number} controllerPID
     * @param {string} target
     */
    constructor(ns, controllerPID, target) {
        let serverDeets = ns.dnet.getServerDetails(target);
        this.ns = ns;
        this.controllerPID = controllerPID;
        this.target = target;
        this.targetIP = ns.dnsLookup(target);
        this.data = serverDeets.data;
        this.passwordHint = serverDeets.passwordHint;
        this.passwordLength = serverDeets.passwordLength;
        this.passwordFormat = serverDeets.passwordFormat;
        this.modelId = '' + serverDeets.modelId;
        this.requiredCharisma = serverDeets.requiredCharismaSkill;

        this.logs = [];
        this.logStrings = [];
    }

    async gatherHeartbleed(expectantly = true) {
        //skip if no password attempts have been made recently

        if (this.#hasAttemptedPasswordRecently == true) {
            let heartbleed = await this.ns.dnet.heartbleed(this.target, {
                peek: true,
                logsToCapture: 200,
            });

            for (const log of heartbleed.logs) {
                if (
                    typeof log == 'string' &&
                    log.startsWith('{')
                ) {
                    if (
                        this.logs.findIndex((existingLog) =>
                            JSON.stringify(existingLog) == log
                        ) == -1
                    ) {
                        this.logs.push(JSON.parse(log));
                        this.logStrings.push(log);
                    }
                }
            }
            this.#hasAttemptedPasswordRecently = false;
        }

        //in most cases, we are checking heartbleed after a password attempt. So, if we get no new logs
        //then something went wrong. The most likely cause is that the target is no longer adjacent,
        //in which case we should end the script entirely.
        if (expectantly == true && this.logs.length <= this.#previousLogsAmount) {
            if (this.isTargetStillAdjacent() == false) {
                this.ns.exit();
            } else {
                //This could possibly happen when another script already sent out all the require password attempts
                //and the logs already had all the requisite passwords in it, so there wouldnt be any new logs
                //so in theory this shouldnt even be an issue.
                this.createDebugString('Expected heartbleed');
            }
        }
        this.#previousLogsAmount = this.logs.length;
    }

    //If the password attempt is successful, it will write to the controller port and exit the script
    //If the attempt fails, end script if target is no longer adjacent.
    async attemptPassword(password, confidently = false, allowDuplicateAttempts = false) {
        this.#lastPasswordAttempted = password;
        //no need to do a password thats already in the logs, unless it was a successful one.
        //except for something like the labrynth, in which we allow duplicate attempts
        if (
            this.findLogByPasswordAttempted(password) != undefined &&
            this.findLogByPasswordAttempted(password).code != 200 &&
            allowDuplicateAttempts == false
        ) {
            return false;
        }

        this.#lastRealPasswordAttempted = password;
        this.#realPasswordAttempts++;
        this.#hasAttemptedPasswordRecently = true;
        if ((await this.ns.dnet.authenticate(this.target, password)).success == true) {
            if (this.modelId != '(The Labyrinth)') {
                this.createDebugString('Password Success');
                //postMessage(this.ns, 'Darkweb Cracker', 'Password success:' + this.createDebugString())
            }

            this.ns.writePort(
                this.controllerPID,
                JSON.stringify({ target: this.target, password: password }),
            );
            this.ns.exit();
        } else {
            if (this.isTargetStillAdjacent() == false) {
                //the target has left range, end attempts entirely
                this.ns.exit();
            }
            if (confidently == true) {
                this.createDebugString('Password Fail');
            }
        }
        //returns that there was an actual password attempt
        return true;
    }

    async passwordBlaster(passwordList) {
        for (const password of passwordList) {
            await this.attemptPassword(password);
        }
        await this.gatherHeartbleed();
        //if we dont have as many logs as the amount of passwords tried, the server may have rebooted or something.
        //attempt the passwords again, all checks for adjacencu and such will be handled elsewhere,
        if (this.logs.length < passwordList.length) {
            this.createDebugString('Missing Blaster Logs');
            await this.passwordBlaster(passwordList);
        }
    }

    createRepeatStringList() {
        let repeatStringList = [];
        if (this.passwordFormat == 'numeric' || this.passwordFormat == 'alphanumeric') {
            for (let i = 0; i < 10; i++) {
                repeatStringList.push(String(i).repeat(this.passwordLength));
            }
        }
        if (
            this.passwordFormat == 'alphanumeric' || this.passwordFormat == 'alphabetic'
        ) {
            for (let i = 0; i < 26; i++) {
                repeatStringList.push(
                    String.fromCharCode(97 + i).repeat(this.passwordLength),
                );
                repeatStringList.push(
                    String.fromCharCode(65 + i).repeat(this.passwordLength),
                );
            }
        }
        return repeatStringList;
    }

    findLogByPasswordAttempted(passwordAttempted) {
        return this.logs.find((log) => log.passwordAttempted == passwordAttempted);
    }

    isTargetStillAdjacent() {
        return this.ns.dnet.getServerDetails(this.target).isConnectedToCurrentServer;
    }

    async checkForPreviousSuccess() {
        await this.gatherHeartbleed(false);
        let successLog = this.logs.find((log) => log.code == 200);
        if (successLog != undefined) {
            await this.attemptPassword(successLog.passwordAttempted, true, true);
        }
    }

    createDebugString(issueString) {
        let debugString = '';
        if (issueString != undefined) {
            debugString += issueString.substring(0, 20).padEnd(20, ' ');
        }
        debugString += ' | Type: ' + this.modelId.substring(0, 15).padEnd(15, ' ');
        debugString += ' | Path: ' +
            this.ns.getHostname().substring(0, 12).padEnd(12, ' ') + ' > ' +
            this.target.substring(0, 12).padEnd(12, ' ');
        debugString += ' | PID: ' +
            String(this.ns.pid).substring(String(this.ns.pid).length - 4).padStart(
                4,
                '0',
            );
        debugString += ' | Pass/Real: ' +
            (this.#lastPasswordAttempted.substring(0, 10) + ' / ' +
                this.#lastRealPasswordAttempted.substring(0, 10)).padEnd(23, ' ');
        debugString += ' | Length: ' + String(this.passwordLength).padStart(2, '0');
        debugString += ' | Logs/Attempts: ' + String(this.logs.length).padStart(3, '0') +
            ' / ' + String(this.#realPasswordAttempts).padStart(3, '0');
        debugString += ' | Nearby: ' +
            String(this.isTargetStillAdjacent()).padEnd(5, ' ');
        debugString += ' | Format: ' + this.passwordFormat;

        debugString = debugString.replaceAll('%', '*');
        if (issueString != undefined) {
            this.ns.writePort(2, {
                type: this.modelId.replace(/[^\w\s]/gi, ''),
                message: debugString,
            });
        }
        return debugString;
    }
}
