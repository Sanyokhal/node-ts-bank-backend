import express, {Response} from "express";
import {JwtAuth} from "../middlewares/jwtMiddleware"
import connectToDatabase from "../db_connect";
import {AuthRequest} from "../classes/AuthRequest";
import StatisticsDatabase from "../classes/StatisticsDatabase";
import {UserInterface} from "../interfaces/UserInterface";
import Helper from "../classes/Helper";
import moment from "moment/moment";

const router = express.Router()

async function getDb(): Promise<StatisticsDatabase> {
    const database = await connectToDatabase()
    return new StatisticsDatabase(database);
}

router.get('/overall', JwtAuth, async (req: AuthRequest, res: Response) => {
    let db: StatisticsDatabase = await getDb();
    let str_tmstmp = moment().startOf('month').unix()
    let end_tmstmp = moment().unix()
    if (req.body != undefined) {
        if (req.body.start_timestamp != undefined && req.body.end_timestamp != undefined) {
            let strt_tmp = new Helper().sanitaze(req.body.start_timestamp, 'number');
            let end_tmp = new Helper().sanitaze(req.body.end_timestamp, 'number');

            if (strt_tmp != null && end_tmp != null) {
                if (strt_tmp <= 0) {
                    res.status(400).send({"message": "Start cant less or equal to 0"})
                }
                if (end_tmp <= 0) {
                    res.status(400).send({"message": "Start cant less or equal to 0"})
                }
                if (end_tmp <= str_tmstmp) {
                    res.status(400).send({"message": "Start cant be greater than end"})
                }
                str_tmstmp = strt_tmp
                end_tmstmp = end_tmp
            }
        }
    }
    let sql_res = await db.getTotal(req.user as UserInterface, str_tmstmp, end_tmstmp)
    res.send(sql_res);
})
router.get('/overall/:acc_id', JwtAuth, async (req: AuthRequest, res: Response) => {
    let db: StatisticsDatabase = await getDb();
    let str_tmstmp = moment().startOf('month').unix()
    let end_tmstmp = moment().unix()
    const account_id = new Helper().sanitaze(req.params.acc_id, 'number')
    if (account_id == null) {
        res.status(400).send({
            message: 'Bad data'
        })
    }
    if (req.body != undefined) {
        if (req.body.start_timestamp != undefined && req.body.end_timestamp != undefined) {
            let strt_tmp = new Helper().sanitaze(req.body.start_timestamp, 'number');
            let end_tmp = new Helper().sanitaze(req.body.end_timestamp, 'number');

            if (strt_tmp != null && end_tmp != null) {
                if (strt_tmp <= 0) {
                    res.status(400).send({"message": "Start cant less or equal to 0"})
                }
                if (end_tmp <= 0) {
                    res.status(400).send({"message": "Start cant less or equal to 0"})
                }
                if (end_tmp <= str_tmstmp) {
                    res.status(400).send({"message": "Start cant be greater than end"})
                }
                str_tmstmp = strt_tmp
                end_tmstmp = end_tmp
            }
        }
    }
    let sql_res = await db.getTotalForAccount(req.user as UserInterface, account_id, str_tmstmp, end_tmstmp)
    res.send(sql_res);
})
router.get('/byMonth', JwtAuth, async (req: AuthRequest, res: Response) => {
    let db: StatisticsDatabase = await getDb();
    let str_tmstmp = moment().startOf('month').unix()
    let end_tmstmp = moment().unix()
    if (req.body != undefined) {
        if (req.body.start_timestamp != undefined && req.body.end_timestamp != undefined) {
            let strt_tmp = new Helper().sanitaze(req.body.start_timestamp, 'number');
            let end_tmp = new Helper().sanitaze(req.body.end_timestamp, 'number');

            if (strt_tmp != null && end_tmp != null) {
                if (strt_tmp <= 0) {
                    res.status(400).send({"message": "Start cant less or equal to 0"})
                }
                if (end_tmp <= 0) {
                    res.status(400).send({"message": "Start cant less or equal to 0"})
                }
                if (end_tmp <= str_tmstmp) {
                    res.status(400).send({"message": "Start cant be greater than end"})
                }
                str_tmstmp = strt_tmp
                end_tmstmp = end_tmp
            }
        }
    }
    const resp = await db.getTotalByMonth(req.user as UserInterface, str_tmstmp, end_tmstmp)
    res.send(resp)
})
router.get('/byCategories', JwtAuth, async (req: AuthRequest, res: Response) => {
    let db: StatisticsDatabase = await getDb();
    let str_tmstmp = moment().startOf('month').unix()
    let end_tmstmp = moment().unix()
    if (req.body != undefined) {
        if (req.body.start_timestamp != undefined && req.body.end_timestamp != undefined) {
            let strt_tmp = new Helper().sanitaze(req.body.start_timestamp, 'number');
            let end_tmp = new Helper().sanitaze(req.body.end_timestamp, 'number');

            if (strt_tmp != null && end_tmp != null) {
                if (strt_tmp <= 0) {
                    res.status(400).send({"message": "Start cant less or equal to 0"})
                }
                if (end_tmp <= 0) {
                    res.status(400).send({"message": "Start cant less or equal to 0"})
                }
                if (end_tmp <= str_tmstmp) {
                    res.status(400).send({"message": "Start cant be greater than end"})
                }
                str_tmstmp = strt_tmp
                end_tmstmp = end_tmp
            }
        }
    }
    const resp = await db.getByCategories(req.user as UserInterface, str_tmstmp, end_tmstmp)
    res.send(resp)
})

export default router;