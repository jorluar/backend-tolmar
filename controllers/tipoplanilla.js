'use strict'
const validator = require('validator')
const mysqlConnection = require('../database/db.js');

const controller = {
    //--Habilitar un tipo de planilla específico--//
    htplan: (req, res) => { 
        let idtp = req.params.id;

        mysqlConnection.query("UPDATE fc_tipo_nomina Set fctn_estado = 'Habilitado' Where fctn_id="+idtp, (err, rows)=>{
            if(err){
                return res.status(500).send({
                    status: "Error",
                    message: "Error al habilitar tipo de planilla!"
                })  
            }
            return res.status(200).send({
                status: "Success"
            });        
        })
    },
    //--Deshabilitar un tipo de planilla específico--//
    dhtplan: (req, res) => { 
        let idtp = req.params.id;

        mysqlConnection.query("UPDATE fc_tipo_nomina Set fctn_estado = 'Deshabilitado' Where fctn_id="+idtp, (err, rows)=>{
            if(err){
                return res.status(500).send({
                    status: "Error",
                    message: "Error al deshabilitar tipo de planilla!"
                })  
            }
            return res.status(200).send({
                status: "Success"
            });        
        })
    },
    //--Información de una tipo de planilla específico--//
    show: (req, res) => { 
        let idma = req.params.id;

		mysqlConnection.query("SELECT * FROM fc_tipo_nomina Where fctn_id="+idma, (err, rows)=>{
            if(err){
                return res.status(500).send({
                    status: "Error",
                    message: "Error al listar tipo de planilla específico!"
                })  
            }
            return res.status(200).send({
                status: "Success",
                tplan: rows
            });        
        })
    },
    //--Información de todos los tipo de planilla registrados--//
    showg: (req, res) => {
		mysqlConnection.query("SELECT * FROM fc_tipo_nomina Order BY fctn_nombre;", (error, rows)=>{
            if(error){
                return res.status(500).send({
                    status: "Error",
                    message: "Error al listar tipo de planilla!"
                })  
            }
            return res.status(200).send({
                status: "Success",
                tplan: rows
            });        
        })
    },
    //--Información de tipo de planilla para select--//
    showsl: (req, res) => {
		mysqlConnection.query("SELECT fctn_id id, fctn_nombre nombre FROM fc_tipo_nomina Where fctn_estado='Habilitado' ORDER BY fctn_nombre;", (error, rows)=>{
            if(error){
                console.log(error)
                return res.status(500).send({
                    status: "Error",
                    message: "Error al listar tipo de planilla!"
                })  
            }
            return res.status(200).send({
                status: "Success",
                tplan: rows
            });        
        })
    }
}

module.exports = controller;