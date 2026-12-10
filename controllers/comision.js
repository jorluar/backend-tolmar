'use strict'
const validator = require('validator')
const mysqlConnection = require('../database/db.js');

const controller = {
    //--Registrar un nuevo comision--//
    save: (req, res) => {
		//-- Recoger los parámetros de la petición
		const params = req.body

        //-- Crear objeto de comisión
        const {fcec_porcentaje, fcec_estado, fcem_id, fcus_id} = params;
        mysqlConnection.query("SELECT * FROM fc_det_comision_empleados Where fcem_id="+fcem_id+";", (error, rows)=>{
            if(error){
                return res.status(500).send({
                    status: "Error",
                    message: "Error al listar comisiones!"
                })  
            }
            if(rows.length > 0){
                return res.status(200).send({
                    status: "Success",
                    type: "Exist",
                    message: "Ya existe empleado en comisión de venta"
                }); 
            }else{
                const query = `
                    INSERT INTO fc_det_comision_empleados (fcec_porcentaje, fcec_estado, fcem_id, fcus_id) VALUES (?, ?, ?, ?);
                `;
                mysqlConnection.query(query, [fcec_porcentaje, fcec_estado, fcem_id, fcus_id], (err, rows)=>{
                    if(err){
                        return res.status(500).send({
                            status: "Error",
                            message: "Error al registrar comisión!",
                            error: err
                        })  
                    }
                    return res.status(200).send({
                        status: "Success",
                        message: "Se registró la comisión correctamente!",
                        type: "Ok"
                    });        
                });
            }
        });
	},
    //--Registrar un nuevo producto que no generará cálculo de comision--//
    savepr: (req, res) => {
        //-- Recoger los parámetros de la petición
        const params = req.body

        //-- Crear objeto de comisión
        const {fcpr_id} = params;

        mysqlConnection.query("SELECT * FROM fc_productos_excluidos Where fcpr_id="+fcpr_id+";", (error, rows)=>{
            if(error){
                return res.status(500).send({
                    status: "Error",
                    message: "Error al listar comisiones!"
                })  
            }
            if(rows.length > 0){
                return res.status(200).send({
                    status: "Success",
                    type: "Exist",
                    message: "Ya existe producto excluido de comisión"
                }); 
            }else{
                const query = `
                    INSERT INTO fc_productos_excluidos (fcpr_id) VALUES (?);
                `;
                mysqlConnection.query(query, [fcpr_id], (err, rows)=>{
                    if(err){
                        return res.status(500).send({
                            status: "Error",
                            message: "Error al registrar producto que no ganará comisión!",
                            error: err
                        })  
                    }
                    return res.status(200).send({
                        status: "Success",
                        type: "Ok",
                        message: "Se agregó el producto correctamente!"
                    });        
                });
            }
        });
    },
    //--Generar reporte para cálculo de comisión
    rptcomi: (req, res) => {
		//-- Recoger los parámetros de la petición
		const params = req.body

        //-- Crear objeto de comisión
        const {filtro, filtrop, fcem_id, fcpr_id, finicio, ffinal} = params;
        
        let query='';
        if(filtro == 'all'){
            //--Todos los empleados - Todos los productos
            if(filtrop == 'allp'){
                //--Todos los productos
                query=`Select v.fcvta_fecha fecha, concat(e.fcem_primer_nombre, ' ', e.fcem_primer_apellido) empleado, p.fcpr_nombre producto, d.fcdv_cantidad cantidad, 
                d.fcdv_precio_ventaf precio, d.fcdv_importe importe, c.fcec_porcentaje p_comi, (d.fcdv_importe * (c.fcec_porcentaje/100)) t_comi from fc_ventas v Inner Join 
                fc_det_ventas d On v.fcvta_id=d.fcvta_id Inner Join fc_usuarios u On v.fcus_id=u.fcus_id Inner Join fc_empleados e On u.fcem_id=e.fcem_id Inner Join 
                fc_det_comision_empleados c On e.fcem_id = c.fcem_id Inner Join fc_productos p On d.fcpr_id=p.fcpr_id Where DATE(v.fcvta_fecha) between DATE('`+finicio+`')
                 and DATE('`+ffinal+`') And d.fcpr_id Not In (Select fcpr_id From fc_productos_excluidos) Order by v.fcvta_fecha, e.fcem_nombre_completo, p.fcpr_nombre;`;
            }else{
                //--Todos los empleados - Producto específico
                query=`Select v.fcvta_fecha fecha, concat(e.fcem_primer_nombre, ' ', e.fcem_primer_apellido) empleado, p.fcpr_nombre producto, d.fcdv_cantidad cantidad, 
                d.fcdv_precio_ventaf precio, d.fcdv_importe importe, c.fcec_porcentaje p_comi, (d.fcdv_importe * (c.fcec_porcentaje/100)) t_comi from fc_ventas v Inner Join 
                fc_det_ventas d On v.fcvta_id=d.fcvta_id Inner Join fc_usuarios u On v.fcus_id=u.fcus_id Inner Join fc_empleados e On u.fcem_id=e.fcem_id Inner Join 
                fc_det_comision_empleados c On e.fcem_id = c.fcem_id Inner Join fc_productos p On d.fcpr_id=p.fcpr_id Where DATE(v.fcvta_fecha) between DATE(`+finicio+`)
                 and DATE('`+ffinal+`') And d.fcpr_id = `+fcpr_id+` And d.fcpr_id Not In (Select fcpr_id From fc_productos_excluidos) Order by v.fcvta_fecha, e.fcem_nombre_completo, p.fcpr_nombre;`;
            }
        }else{
            //--Empleado específico - Todos los productos
            if(filtrop == 'allp'){
                //--Todos los productos
                query=`Select v.fcvta_fecha fecha, concat(e.fcem_primer_nombre, ' ', e.fcem_primer_apellido) empleado, p.fcpr_nombre producto, d.fcdv_cantidad cantidad, 
                d.fcdv_precio_ventaf precio, d.fcdv_importe importe, c.fcec_porcentaje p_comi, (d.fcdv_importe * (c.fcec_porcentaje/100)) t_comi from fc_ventas v Inner Join 
                fc_det_ventas d On v.fcvta_id=d.fcvta_id Inner Join fc_usuarios u On v.fcus_id=u.fcus_id Inner Join fc_empleados e On u.fcem_id=e.fcem_id Inner Join 
                fc_det_comision_empleados c On e.fcem_id = c.fcem_id Inner Join fc_productos p On d.fcpr_id=p.fcpr_id Where DATE(v.fcvta_fecha) between DATE('`+finicio+`')
                 and DATE('`+ffinal+`') And u.fcem_id = `+fcem_id+` And d.fcpr_id Not In (Select fcpr_id From fc_productos_excluidos) Order by v.fcvta_fecha, e.fcem_nombre_completo, p.fcpr_nombre;`;
            }else{
                //--Empleado específico - Producto específico
                query=`Select v.fcvta_fecha fecha, concat(e.fcem_primer_nombre, ' ', e.fcem_primer_apellido) empleado, p.fcpr_nombre producto, d.fcdv_cantidad cantidad, 
                d.fcdv_precio_ventaf precio, d.fcdv_importe importe, c.fcec_porcentaje p_comi, (d.fcdv_importe * (c.fcec_porcentaje/100)) t_comi from fc_ventas v Inner Join 
                fc_det_ventas d On v.fcvta_id=d.fcvta_id Inner Join fc_usuarios u On v.fcus_id=u.fcus_id Inner Join fc_empleados e On u.fcem_id=e.fcem_id Inner Join 
                fc_det_comision_empleados c On e.fcem_id = c.fcem_id Inner Join fc_productos p On d.fcpr_id=p.fcpr_id Where DATE(v.fcvta_fecha) between DATE('`+finicio+`')
                 and DATE('`+ffinal+`') And u.fcem_id = `+fcem_id+` And d.fcpr_id = `+fcpr_id+` And d.fcpr_id Not In (Select fcpr_id From fc_productos_excluidos) Order by v.fcvta_fecha, e.fcem_nombre_completo, p.fcpr_nombre;`;
            }
        }
        mysqlConnection.query(query, (error, rows)=>{
            if(error){
                return res.status(500).send({
                    status: "Error",
                    message: "Error al generar reporte de comisiones!"
                })  
            }
            if(rows.length > 0){
                return res.status(200).send({
                    status: "Success",
                    type: "Ok",
                    comision: rows
                });   
            }else{
                return res.status(200).send({
                    status: "Success",
                    type: "Empty"
                });  
            }  
        });
    },
    //--Actualización de un comision en específico--//
    update: (req, res) => {
		//--Recoger datos dla comisión
		const params = req.body;
        //--Comprobar si nuevo comisión existe en base de datos--//
        mysqlConnection.query("SELECT * FROM fc_det_comision_empleados WHERE fcec_id = "+params.fcec_id+";", (err, rowsalm)=>{
            if(err){
                return res.status(500).send({
                    status: "Error",
                    message: "Error al buscar comisión específico!"
                })  
            }
            if (rowsalm.length > 0) {
                //-- Si existe --//
                //-- Crear objeto de comisión
                const {fcec_porcentaje, fcec_estado, fcem_id, fcec_id} = params;
                const query = `
                    UPDATE fc_det_comision_empleados SET fcec_porcentaje=?, fcec_estado=?, fcem_id=? WHERE fcec_id=?;
                `;
                //--Actualizar información dla comisión--//
                mysqlConnection.query(query, [fcec_porcentaje, fcec_estado, fcem_id, fcec_id], (err, rows)=>{
                    if(err){
                        return res.status(500).send({
                            status: "Error",
                            message: "Error al actualizar detalle de comisión!",
                            error: err
                        })  
                    }
                    return res.status(200).send({
                        status: "Success",
                        message: "Se actualizó la comisión correctamente!"
                    });        
                }); 
            }else{
                return res.status(500).send({
                    status: "Empty",
                    message: "la comisión "+params.fcec_id+" no está registrado!"
                });  
            }
        });
    },
    //--Información de un comision específico--//
    show: (req, res) => { 
        let idcomi = req.params.id;

		mysqlConnection.query("SELECT * FROM fc_det_comision_empleados Where fcec_id="+idcomi, (err, rows)=>{
            if(err){
                return res.status(500).send({
                    status: "Error",
                    message: "Error al listar comisión!"
                })  
            }
            return res.status(200).send({
                status: "Success",
                comision: rows
            });        
        })
    },
    //--Eliminar producto excluido de un comision de venta--//
    delpro: (req, res) => { 
        let idpro = req.params.id;

		mysqlConnection.query("Delete FROM fc_productos_excluidos Where fcpx_id="+idpro, (err, rows)=>{
            if(err){
                return res.status(500).send({
                    status: "Error", 
                    message: "Error al eliminar producto excluido de calculo de comisión!"
                })  
            }
            return res.status(200).send({
                status: "Success"
            });        
        })
    },
    //--Información de todas las comisiones habilitados--//
    showh: (req, res) => {
		mysqlConnection.query("SELECT * FROM fc_det_comision_empleados Where fcec_estado='Habilitado' ORDER BY fcem_id;", (error, rows)=>{
            if(error){
                console.log(error)
                return res.status(500).send({
                    status: "Error",
                    message: "Error al listar comisiones!"
                })  
            }
            return res.status(200).send({
                status: "Success",
                comision: rows
            });        
        })
    },
    //--Información de todas las comisiones habilitados--//
    showgpr: (req, res) => {
		mysqlConnection.query("SELECT e.fcpx_id id, e.fcpr_id pid, p.fcpr_nombre producto FROM fc_productos_excluidos e Inner Join fc_productos p On e.fcpr_id=p.fcpr_id ORDER BY p.fcpr_nombre;", (error, rows)=>{
            if(error){
                console.log(error)
                return res.status(500).send({
                    status: "Error",
                    message: "Error al listar comisiones!"
                })  
            }
            return res.status(200).send({
                status: "Success",
                product: rows
            });        
        })
    },
    //--Información de todas las comisiones registrados--//
    showg: (req, res) => {
		mysqlConnection.query("SELECT c.fcec_id, c.fcec_porcentaje porcentaje, c.fcec_estado estado, e.fcem_id, e.fcem_nombre_completo empleado FROM fc_det_comision_empleados c Inner Join fc_empleados e On c.fcem_id=e.fcem_id Order BY e.fcem_nombre_completo;", (error, rows)=>{
            if(error){
                return res.status(500).send({
                    status: "Error",
                    message: "Error al listar comisiones!"
                })  
            }
            return res.status(200).send({
                status: "Success",
                comision: rows
            });        
        })
    }
}

module.exports = controller;