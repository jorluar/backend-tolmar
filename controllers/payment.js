const controller = {
    createSession: (req, res) => {
        return res.status(200).send({
            status: "Success",
            message: "Checkout!",
        }) 
    }
}

module.exports = controller;