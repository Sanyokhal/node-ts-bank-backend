import express, {Request, Response} from "express";
import dotenv from "dotenv";
import UserRouter from './Routers/UserRouter'
import cookieParser from 'cookie-parser';
import AccountRouter from "./Routers/AccountRouter";
import startJobs from './jobs/jobs'
import TransfersRouter from "./Routers/TransfersRouter";
import StatisticsRouter from "./Routers/StatisticsRouter";

dotenv.config()
startJobs();
const app = express()
app.use(cookieParser());
app.use(express.json());
app.use(express.urlencoded({extended: true}));

app.get("/", (req: Request, res: Response) => {
    res.send("Login pls")
})
app.use("/user", UserRouter);
app.use("/accounts", AccountRouter);
app.use("/transfer", TransfersRouter);
app.use("/statistics", StatisticsRouter);
// app.use("/{*any}", (req, res) => {
//     res.status(404).send("Oops wrong")
// })
const port = process.env.SERVER_PORT || 8080

app.listen(port, () => {
    // console.log(`Server running on port ${port}`)
})

