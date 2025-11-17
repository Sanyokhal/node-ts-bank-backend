import processTransfers from "./processTransfers";
import checkForSuspicious from "./checkForSuspicious";
function startJobs() {
    checkForSuspicious()
    processTransfers();
}

export default startJobs;