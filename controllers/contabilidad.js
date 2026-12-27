'use strict'
const validator = require('validator')
const mysqlConnection = require('../database/db.js');

const controller = {
    //--Registrar una nueva ingreso/gasto--//
    save: (req, res) => {
		//-- Recoger los parámetros de la petición
		const params = req.body;

        //-- Crear objeto de ingreso/gasto
        const {fces_fecha, fces_tipo, fces_descripcion, fces_monto, fces_no_factura, fces_proveedor, fcem_id, fcus_id} = params;
        const query = `
            INSERT INTO fc_ingresos_gastos (fces_fecha, fces_tipo, fces_descripcion, fces_monto, fces_no_factura, fces_proveedor, fcem_id, fces_fecha_crea, fces_fecha_mod, fcus_id) VALUES (?, ?, ?, ?, ?, ?, ?, DATE_SUB(NOW(), INTERVAL 6 HOUR), DATE_SUB(NOW(), INTERVAL 6 HOUR), ?);
        `;
        mysqlConnection.query(query, [fces_fecha, fces_tipo, fces_descripcion, fces_monto, fces_no_factura, fces_proveedor, fcem_id, fcus_id], (err, rows)=>{
            if(err){
                return res.status(500).send({
                    status: "Error",
                    message: "Error al registrar ingreso/gasto!",
                    error: err
                })  
            }
            return res.status(200).send({
                status: "Success",
                message: "Se registró ingreso/gasto correctamente!"
            });        
        });
	},
    //--Actualización de una ingreso/gasto específico--//
    update: (req, res) => {
		//--Recoger datos del ingreso/gasto
		const params = req.body;
        
        //--Comprobar si nuevo ingreso/gasto existe en base de datos--//
        mysqlConnection.query("SELECT * FROM fc_ingresos_gastos WHERE fces_id = "+params.fces_id+";", (err, rowses)=>{
            if(err){
                return res.status(500).send({
                    status: "Error",
                    message: "Error al buscar ingreso/gasto específica!"
                })  
            }
            if (rowses.length > 0) {
                //-- Si existe --//
                //-- Crear objeto de ingreso/gasto
                const {fces_id, fces_fecha, fces_tipo, fces_descripcion, fces_monto, fces_no_factura, fces_proveedor, fcus_id, fcem_id} = params;
                const query = `
                    UPDATE fc_ingresos_gastos SET fces_fecha=?, fces_tipo=?, fces_descripcion=?, fces_monto=?, fces_no_factura=?, fces_proveedor=?, fcem_id=?, fces_fecha_mod=DATE_SUB(NOW(), INTERVAL 6 HOUR), fcus_id=? WHERE fces_id=?;
                `;
                //--Actualizar información dla ingreso/gasto--//
                mysqlConnection.query(query, [fces_fecha, fces_tipo, fces_descripcion, fces_monto, fces_no_factura, fces_proveedor, fcem_id, fcus_id, fces_id], (err, rows)=>{
                    if(err){
                        return res.status(500).send({
                            status: "Error",
                            message: "Error al actualizar ingreso/gasto!",
                            error: err
                        })  
                    }
                    return res.status(200).send({
                        status: "Success",
                        message: "Se actualizó el ingreso/gasto correctamente!"
                    });        
                }); 
            }else{
                return res.status(500).send({
                    status: "Empty",
                    message: "El ingreso/gasto "+params.fces_id+" no está registrado!"
                });  
            }
        });
    },
    //--Información de una ingreso/gasto específico--//
    show: (req, res) => { 
        let ides = req.params.id;
        //--Traer ultimo codigo registrado de la categoria
        mysqlConnection.query("SELECT * FROM fc_ingresos_gastos c Inner Join fc_usuarios u on c.fcus_id=u.fcus_id Where c.fces_id="+ides, (err, rows)=>{
            if(err){
                return res.status(500).send({
                    status: "Error",
                    message: "Error al consultar ingreso/gasto especifico"
                })  
            }
            if(rows.length > 0){
                return res.status(200).send({
                    status: "Success",
                    type: "Ok",
                    ingast: rows
                });
            }else{
                return res.status(200).send({
                    status: "Success",
                    type: "Empty"
                });
            }    
            
        });
    },
     //--Información de un salidas tipo inversión--//
    showi: (req, res) => { 
        mysqlConnection.query("Select IFNULL(sum(fces_monto),0) total From fc_ingresos_gastos Where fces_fecha=DATE(DATE_SUB(NOW(), INTERVAL 6 HOUR)) and fces_tipo='Inversión';", (err, rows)=>{
            if(err){
                return res.status(500).send({
                    status: "Error",
                    message: "Error al consultar monto en compras realizadas en fecha actual."
                })  
            }
            if(rows.length > 0){
                return res.status(200).send({
                    status: "Success",
                    type: "Ok",
                    total: rows[0].total
                });
            }else{
                return res.status(200).send({
                    status: "Success",
                    type: "Empty"
                });
            }    
        });
    },
    //--Información de todas las unidades de medida registradas--//
    showg: (req, res) => {
		mysqlConnection.query("SELECT c.*, u.fcus_nombre usuario, e.fcem_id idem, e.fcem_nombre_completo empleado FROM fc_ingresos_gastos c Inner Join fc_usuarios u on c.fcus_id=u.fcus_id Inner Join fc_empleados e On e.fcem_id=c.fcem_id Order BY c.fces_fecha desc limit 1000;", (error, rows)=>{
            if(error){
                console.log(error)
                return res.status(500).send({
                    status: "Error",
                    message: "Error al listar ingreso/gasto!"
                })  
            }
            if(rows.length > 0){
                return res.status(200).send({
                    status: "Success",
                    type: "Ok",
                    ingast: rows
                });
            }else{
                return res.status(200).send({
                    status: "Success",
                    type: "Empty"
                });
            }      
        })
    },
    showrpt: (req, res) => {
        const params = req.body;
        const {tipo, fechai, fechaf} = params;

		mysqlConnection.query(`SELECT c.fces_fecha fecha, c.fces_tipo tipo, SUBSTRING(c.fces_descripcion, 1,50) descrip, c.fces_proveedor prov, c.fces_no_factura nfact, c.fces_monto monto, u.fcus_nombre usuario, e.fcem_nombre_completo empleado FROM fc_ingresos_gastos c Inner Join fc_usuarios u on c.fcus_id=u.fcus_id Inner Join fc_empleados e On e.fcem_id=c.fcem_id 
        Where c.fces_tipo='`+tipo+`' and c.fces_fecha between '`+fechai+`' and '`+fechaf+`' Order BY c.fces_fecha desc;`, (error, rows)=>{
            if(error){
                console.log(error)
                return res.status(500).send({
                    status: "Error",
                    message: "Error al listar reporte de ingresos/gastos!"
                })  
            }
            if(rows.length > 0){
                return res.status(200).send({
                    status: "Success",
                    type: "Ok",
                    rpt: rows
                });
            }else{
                return res.status(200).send({
                    status: "Success",
                    type: "Empty"
                });
            }      
        })
    }
}

module.exports = controller;