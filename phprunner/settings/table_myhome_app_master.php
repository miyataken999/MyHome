<?php
global $runnerTableSettings;
$runnerTableSettings['myhome_app_master'] = array(
	'name' => 'myhome_app_master',
	'shortName' => 'myhome_app_master',
	'pagesByType' => array(
		'add' => array( 
			'add' 
		),
		'export' => array( 
			'export' 
		),
		'import' => array( 
			'import' 
		),
		'edit' => array( 
			'edit' 
		),
		'view' => array( 
			'view' 
		),
		'list' => array( 
			'list' 
		),
		'print' => array( 
			'print' 
		),
		'search' => array( 
			'search' 
		) 
	),
	'pageTypes' => array(
		'add' => 'add',
		'export' => 'export',
		'import' => 'import',
		'edit' => 'edit',
		'view' => 'view',
		'list' => 'list',
		'print' => 'print',
		'search' => 'search' 
	),
	'defaultPages' => array(
		'add' => 'add',
		'export' => 'export',
		'import' => 'import',
		'edit' => 'edit',
		'view' => 'view',
		'list' => 'list',
		'print' => 'print',
		'search' => 'search' 
	),
	'afterEditDetails' => 'myhome_app_master',
	'afterAddDetail' => 'myhome_app_master',
	'detailsBadgeColor' => '5f9ea0',
	'sql' => 'SELECT
	app_id,
	app_name,
	tab_label,
	owner_name,
	gss_url,
	gas_script_id,
	site_url,
	colab_notebook_url,
	data_table_name,
	bpms_json,
	ui_meta_json,
	mermaid_flow,
	default_sql,
	plugin_html_name,
	status,
	updated_at
FROM
	myhome_app_master',
	'keyFields' => array( 
		'app_id' 
	),
	'deviceHideFields' => array(
		'1' => array( 
			 
		),
		'5' => array( 
			 
		) 
	),
	'fields' => array(
		'app_id' => array(
			'name' => 'app_id',
			'goodName' => 'app_id',
			'strField' => 'app_id',
			'index' => 1,
			'type' => 202,
			'sqlExpression' => 'app_id',
			'viewFormats' => array(
				'view' => array(
					 
				) 
			),
			'editFormats' => array(
				'edit' => array(
					 
				) 
			),
			'tableName' => 'myhome_app_master' 
		),
		'app_name' => array(
			'name' => 'app_name',
			'goodName' => 'app_name',
			'strField' => 'app_name',
			'index' => 2,
			'type' => 202,
			'sqlExpression' => 'app_name',
			'viewFormats' => array(
				'view' => array(
					 
				) 
			),
			'editFormats' => array(
				'edit' => array(
					 
				) 
			),
			'tableName' => 'myhome_app_master' 
		),
		'tab_label' => array(
			'name' => 'tab_label',
			'goodName' => 'tab_label',
			'strField' => 'tab_label',
			'index' => 3,
			'type' => 202,
			'sqlExpression' => 'tab_label',
			'viewFormats' => array(
				'view' => array(
					 
				) 
			),
			'editFormats' => array(
				'edit' => array(
					 
				) 
			),
			'tableName' => 'myhome_app_master' 
		),
		'owner_name' => array(
			'name' => 'owner_name',
			'goodName' => 'owner_name',
			'strField' => 'owner_name',
			'index' => 4,
			'type' => 202,
			'sqlExpression' => 'owner_name',
			'viewFormats' => array(
				'view' => array(
					 
				) 
			),
			'editFormats' => array(
				'edit' => array(
					 
				) 
			),
			'tableName' => 'myhome_app_master' 
		),
		'gss_url' => array(
			'name' => 'gss_url',
			'goodName' => 'gss_url',
			'strField' => 'gss_url',
			'index' => 5,
			'type' => 202,
			'sqlExpression' => 'gss_url',
			'viewFormats' => array(
				'view' => array(
					 
				) 
			),
			'editFormats' => array(
				'edit' => array(
					 
				) 
			),
			'tableName' => 'myhome_app_master' 
		),
		'gas_script_id' => array(
			'name' => 'gas_script_id',
			'goodName' => 'gas_script_id',
			'strField' => 'gas_script_id',
			'index' => 6,
			'type' => 202,
			'sqlExpression' => 'gas_script_id',
			'viewFormats' => array(
				'view' => array(
					 
				) 
			),
			'editFormats' => array(
				'edit' => array(
					 
				) 
			),
			'tableName' => 'myhome_app_master' 
		),
		'site_url' => array(
			'name' => 'site_url',
			'goodName' => 'site_url',
			'strField' => 'site_url',
			'index' => 7,
			'type' => 202,
			'sqlExpression' => 'site_url',
			'viewFormats' => array(
				'view' => array(
					 
				) 
			),
			'editFormats' => array(
				'edit' => array(
					 
				) 
			),
			'tableName' => 'myhome_app_master' 
		),
		'colab_notebook_url' => array(
			'name' => 'colab_notebook_url',
			'goodName' => 'colab_notebook_url',
			'strField' => 'colab_notebook_url',
			'index' => 8,
			'type' => 202,
			'sqlExpression' => 'colab_notebook_url',
			'viewFormats' => array(
				'view' => array(
					 
				) 
			),
			'editFormats' => array(
				'edit' => array(
					 
				) 
			),
			'tableName' => 'myhome_app_master' 
		),
		'data_table_name' => array(
			'name' => 'data_table_name',
			'goodName' => 'data_table_name',
			'strField' => 'data_table_name',
			'index' => 9,
			'type' => 202,
			'sqlExpression' => 'data_table_name',
			'viewFormats' => array(
				'view' => array(
					 
				) 
			),
			'editFormats' => array(
				'edit' => array(
					 
				) 
			),
			'tableName' => 'myhome_app_master' 
		),
		'bpms_json' => array(
			'name' => 'bpms_json',
			'goodName' => 'bpms_json',
			'strField' => 'bpms_json',
			'index' => 10,
			'type' => 202,
			'sqlExpression' => 'bpms_json',
			'viewFormats' => array(
				'view' => array(
					 
				) 
			),
			'editFormats' => array(
				'edit' => array(
					 
				) 
			),
			'tableName' => 'myhome_app_master' 
		),
		'ui_meta_json' => array(
			'name' => 'ui_meta_json',
			'goodName' => 'ui_meta_json',
			'strField' => 'ui_meta_json',
			'index' => 11,
			'type' => 202,
			'sqlExpression' => 'ui_meta_json',
			'viewFormats' => array(
				'view' => array(
					 
				) 
			),
			'editFormats' => array(
				'edit' => array(
					 
				) 
			),
			'tableName' => 'myhome_app_master' 
		),
		'mermaid_flow' => array(
			'name' => 'mermaid_flow',
			'goodName' => 'mermaid_flow',
			'strField' => 'mermaid_flow',
			'index' => 12,
			'type' => 202,
			'sqlExpression' => 'mermaid_flow',
			'viewFormats' => array(
				'view' => array(
					 
				) 
			),
			'editFormats' => array(
				'edit' => array(
					 
				) 
			),
			'tableName' => 'myhome_app_master' 
		),
		'default_sql' => array(
			'name' => 'default_sql',
			'goodName' => 'default_sql',
			'strField' => 'default_sql',
			'index' => 13,
			'type' => 202,
			'sqlExpression' => 'default_sql',
			'viewFormats' => array(
				'view' => array(
					 
				) 
			),
			'editFormats' => array(
				'edit' => array(
					 
				) 
			),
			'tableName' => 'myhome_app_master' 
		),
		'plugin_html_name' => array(
			'name' => 'plugin_html_name',
			'goodName' => 'plugin_html_name',
			'strField' => 'plugin_html_name',
			'index' => 14,
			'type' => 202,
			'sqlExpression' => 'plugin_html_name',
			'viewFormats' => array(
				'view' => array(
					 
				) 
			),
			'editFormats' => array(
				'edit' => array(
					 
				) 
			),
			'tableName' => 'myhome_app_master' 
		),
		'status' => array(
			'name' => 'status',
			'goodName' => 'status',
			'strField' => 'status',
			'index' => 15,
			'type' => 202,
			'sqlExpression' => 'status',
			'viewFormats' => array(
				'view' => array(
					 
				) 
			),
			'editFormats' => array(
				'edit' => array(
					 
				) 
			),
			'tableName' => 'myhome_app_master' 
		),
		'updated_at' => array(
			'name' => 'updated_at',
			'goodName' => 'updated_at',
			'strField' => 'updated_at',
			'index' => 16,
			'type' => 202,
			'sqlExpression' => 'updated_at',
			'viewFormats' => array(
				'view' => array(
					 
				) 
			),
			'editFormats' => array(
				'edit' => array(
					 
				) 
			),
			'tableName' => 'myhome_app_master' 
		) 
	),
	'query' => array(
		'sql' => 'SELECT
	app_id,
	app_name,
	tab_label,
	owner_name,
	gss_url,
	gas_script_id,
	site_url,
	colab_notebook_url,
	data_table_name,
	bpms_json,
	ui_meta_json,
	mermaid_flow,
	default_sql,
	plugin_html_name,
	status,
	updated_at
FROM
	myhome_app_master',
		'parsed' => true,
		'type' => 'SQLQuery',
		'fieldList' => array( 
			array(
				'sql' => 'app_id',
				'parsed' => true,
				'type' => 'FieldListItem',
				'alias' => '',
				'expression' => array(
					'sql' => '',
					'parsed' => true,
					'type' => 'SQLField',
					'table' => 'myhome_app_master',
					'name' => 'app_id' 
				),
				'encrypted' => false,
				'columnName' => 'app_id' 
			),
			array(
				'sql' => 'app_name',
				'parsed' => true,
				'type' => 'FieldListItem',
				'alias' => '',
				'expression' => array(
					'sql' => '',
					'parsed' => true,
					'type' => 'SQLField',
					'table' => 'myhome_app_master',
					'name' => 'app_name' 
				),
				'encrypted' => false,
				'columnName' => 'app_name' 
			),
			array(
				'sql' => 'tab_label',
				'parsed' => true,
				'type' => 'FieldListItem',
				'alias' => '',
				'expression' => array(
					'sql' => '',
					'parsed' => true,
					'type' => 'SQLField',
					'table' => 'myhome_app_master',
					'name' => 'tab_label' 
				),
				'encrypted' => false,
				'columnName' => 'tab_label' 
			),
			array(
				'sql' => 'owner_name',
				'parsed' => true,
				'type' => 'FieldListItem',
				'alias' => '',
				'expression' => array(
					'sql' => '',
					'parsed' => true,
					'type' => 'SQLField',
					'table' => 'myhome_app_master',
					'name' => 'owner_name' 
				),
				'encrypted' => false,
				'columnName' => 'owner_name' 
			),
			array(
				'sql' => 'gss_url',
				'parsed' => true,
				'type' => 'FieldListItem',
				'alias' => '',
				'expression' => array(
					'sql' => '',
					'parsed' => true,
					'type' => 'SQLField',
					'table' => 'myhome_app_master',
					'name' => 'gss_url' 
				),
				'encrypted' => false,
				'columnName' => 'gss_url' 
			),
			array(
				'sql' => 'gas_script_id',
				'parsed' => true,
				'type' => 'FieldListItem',
				'alias' => '',
				'expression' => array(
					'sql' => '',
					'parsed' => true,
					'type' => 'SQLField',
					'table' => 'myhome_app_master',
					'name' => 'gas_script_id' 
				),
				'encrypted' => false,
				'columnName' => 'gas_script_id' 
			),
			array(
				'sql' => 'site_url',
				'parsed' => true,
				'type' => 'FieldListItem',
				'alias' => '',
				'expression' => array(
					'sql' => '',
					'parsed' => true,
					'type' => 'SQLField',
					'table' => 'myhome_app_master',
					'name' => 'site_url' 
				),
				'encrypted' => false,
				'columnName' => 'site_url' 
			),
			array(
				'sql' => 'colab_notebook_url',
				'parsed' => true,
				'type' => 'FieldListItem',
				'alias' => '',
				'expression' => array(
					'sql' => '',
					'parsed' => true,
					'type' => 'SQLField',
					'table' => 'myhome_app_master',
					'name' => 'colab_notebook_url' 
				),
				'encrypted' => false,
				'columnName' => 'colab_notebook_url' 
			),
			array(
				'sql' => 'data_table_name',
				'parsed' => true,
				'type' => 'FieldListItem',
				'alias' => '',
				'expression' => array(
					'sql' => '',
					'parsed' => true,
					'type' => 'SQLField',
					'table' => 'myhome_app_master',
					'name' => 'data_table_name' 
				),
				'encrypted' => false,
				'columnName' => 'data_table_name' 
			),
			array(
				'sql' => 'bpms_json',
				'parsed' => true,
				'type' => 'FieldListItem',
				'alias' => '',
				'expression' => array(
					'sql' => '',
					'parsed' => true,
					'type' => 'SQLField',
					'table' => 'myhome_app_master',
					'name' => 'bpms_json' 
				),
				'encrypted' => false,
				'columnName' => 'bpms_json' 
			),
			array(
				'sql' => 'ui_meta_json',
				'parsed' => true,
				'type' => 'FieldListItem',
				'alias' => '',
				'expression' => array(
					'sql' => '',
					'parsed' => true,
					'type' => 'SQLField',
					'table' => 'myhome_app_master',
					'name' => 'ui_meta_json' 
				),
				'encrypted' => false,
				'columnName' => 'ui_meta_json' 
			),
			array(
				'sql' => 'mermaid_flow',
				'parsed' => true,
				'type' => 'FieldListItem',
				'alias' => '',
				'expression' => array(
					'sql' => '',
					'parsed' => true,
					'type' => 'SQLField',
					'table' => 'myhome_app_master',
					'name' => 'mermaid_flow' 
				),
				'encrypted' => false,
				'columnName' => 'mermaid_flow' 
			),
			array(
				'sql' => 'default_sql',
				'parsed' => true,
				'type' => 'FieldListItem',
				'alias' => '',
				'expression' => array(
					'sql' => '',
					'parsed' => true,
					'type' => 'SQLField',
					'table' => 'myhome_app_master',
					'name' => 'default_sql' 
				),
				'encrypted' => false,
				'columnName' => 'default_sql' 
			),
			array(
				'sql' => 'plugin_html_name',
				'parsed' => true,
				'type' => 'FieldListItem',
				'alias' => '',
				'expression' => array(
					'sql' => '',
					'parsed' => true,
					'type' => 'SQLField',
					'table' => 'myhome_app_master',
					'name' => 'plugin_html_name' 
				),
				'encrypted' => false,
				'columnName' => 'plugin_html_name' 
			),
			array(
				'sql' => 'status',
				'parsed' => true,
				'type' => 'FieldListItem',
				'alias' => '',
				'expression' => array(
					'sql' => '',
					'parsed' => true,
					'type' => 'SQLField',
					'table' => 'myhome_app_master',
					'name' => 'status' 
				),
				'encrypted' => false,
				'columnName' => 'status' 
			),
			array(
				'sql' => 'updated_at',
				'parsed' => true,
				'type' => 'FieldListItem',
				'alias' => '',
				'expression' => array(
					'sql' => '',
					'parsed' => true,
					'type' => 'SQLField',
					'table' => 'myhome_app_master',
					'name' => 'updated_at' 
				),
				'encrypted' => false,
				'columnName' => 'updated_at' 
			) 
		),
		'fromList' => array( 
			array(
				'sql' => 'myhome_app_master',
				'parsed' => true,
				'type' => 'FromListItem',
				'table' => array(
					'sql' => 'myhome_app_master',
					'parsed' => true,
					'type' => 'SQLTable',
					'columns' => array( 
						'app_id',
						'app_name',
						'tab_label',
						'owner_name',
						'gss_url',
						'gas_script_id',
						'site_url',
						'colab_notebook_url',
						'data_table_name',
						'bpms_json',
						'ui_meta_json',
						'mermaid_flow',
						'default_sql',
						'plugin_html_name',
						'status',
						'updated_at' 
					),
					'name' => 'myhome_app_master' 
				),
				'joinOn' => array(
					'sql' => '',
					'parsed' => false,
					'type' => 'LogicalExpression',
					'contained' => array( 
						 
					),
					'unionType' => 0,
					'column' => null 
				),
				'joinList' => array(
					'sql' => '',
					'parsed' => true,
					'type' => 'JoinOn',
					'field1' => array( 
						 
					),
					'field2' => array( 
						 
					) 
				),
				'link' => 0 
			) 
		),
		'where' => array(
			'sql' => '',
			'parsed' => false,
			'type' => 'LogicalExpression',
			'contained' => array( 
				 
			),
			'unionType' => 0,
			'column' => null 
		),
		'groupBy' => array( 
			 
		),
		'having' => array(
			'sql' => '',
			'parsed' => false,
			'type' => 'LogicalExpression',
			'contained' => array( 
				 
			),
			'unionType' => 0,
			'column' => null 
		),
		'orderBy' => array( 
			 
		),
		'colsIndex' => array( 
			array(
				'fieldIndex' => 0,
				'orderByIndex' => -1,
				'groupByIndex' => -1,
				'whereIndex' => -1,
				'havingIndex' => -1 
			),
			array(
				'fieldIndex' => 1,
				'orderByIndex' => -1,
				'groupByIndex' => -1,
				'whereIndex' => -1,
				'havingIndex' => -1 
			),
			array(
				'fieldIndex' => 2,
				'orderByIndex' => -1,
				'groupByIndex' => -1,
				'whereIndex' => -1,
				'havingIndex' => -1 
			),
			array(
				'fieldIndex' => 3,
				'orderByIndex' => -1,
				'groupByIndex' => -1,
				'whereIndex' => -1,
				'havingIndex' => -1 
			),
			array(
				'fieldIndex' => 4,
				'orderByIndex' => -1,
				'groupByIndex' => -1,
				'whereIndex' => -1,
				'havingIndex' => -1 
			),
			array(
				'fieldIndex' => 5,
				'orderByIndex' => -1,
				'groupByIndex' => -1,
				'whereIndex' => -1,
				'havingIndex' => -1 
			),
			array(
				'fieldIndex' => 6,
				'orderByIndex' => -1,
				'groupByIndex' => -1,
				'whereIndex' => -1,
				'havingIndex' => -1 
			),
			array(
				'fieldIndex' => 7,
				'orderByIndex' => -1,
				'groupByIndex' => -1,
				'whereIndex' => -1,
				'havingIndex' => -1 
			),
			array(
				'fieldIndex' => 8,
				'orderByIndex' => -1,
				'groupByIndex' => -1,
				'whereIndex' => -1,
				'havingIndex' => -1 
			),
			array(
				'fieldIndex' => 9,
				'orderByIndex' => -1,
				'groupByIndex' => -1,
				'whereIndex' => -1,
				'havingIndex' => -1 
			),
			array(
				'fieldIndex' => 10,
				'orderByIndex' => -1,
				'groupByIndex' => -1,
				'whereIndex' => -1,
				'havingIndex' => -1 
			),
			array(
				'fieldIndex' => 11,
				'orderByIndex' => -1,
				'groupByIndex' => -1,
				'whereIndex' => -1,
				'havingIndex' => -1 
			),
			array(
				'fieldIndex' => 12,
				'orderByIndex' => -1,
				'groupByIndex' => -1,
				'whereIndex' => -1,
				'havingIndex' => -1 
			),
			array(
				'fieldIndex' => 13,
				'orderByIndex' => -1,
				'groupByIndex' => -1,
				'whereIndex' => -1,
				'havingIndex' => -1 
			),
			array(
				'fieldIndex' => 14,
				'orderByIndex' => -1,
				'groupByIndex' => -1,
				'whereIndex' => -1,
				'havingIndex' => -1 
			),
			array(
				'fieldIndex' => 15,
				'orderByIndex' => -1,
				'groupByIndex' => -1,
				'whereIndex' => -1,
				'havingIndex' => -1 
			) 
		),
		'headSql' => 'SELECT',
		'fieldListSql' => 'app_id,
	app_name,
	tab_label,
	owner_name,
	gss_url,
	gas_script_id,
	site_url,
	colab_notebook_url,
	data_table_name,
	bpms_json,
	ui_meta_json,
	mermaid_flow,
	default_sql,
	plugin_html_name,
	status,
	updated_at',
		'fromListSql' => 'FROM
	myhome_app_master',
		'orderBySql' => '',
		'tailSql' => '' 
	),
	'originalTable' => 'myhome_app_master',
	'originalPagesByType' => array(
		'add' => array( 
			'add' 
		),
		'export' => array( 
			'export' 
		),
		'import' => array( 
			'import' 
		),
		'edit' => array( 
			'edit' 
		),
		'view' => array( 
			'view' 
		),
		'list' => array( 
			'list' 
		),
		'print' => array( 
			'print' 
		),
		'search' => array( 
			'search' 
		) 
	),
	'originalPageTypes' => array(
		'add' => 'add',
		'export' => 'export',
		'import' => 'import',
		'edit' => 'edit',
		'view' => 'view',
		'list' => 'list',
		'print' => 'print',
		'search' => 'search' 
	),
	'originalDefaultPages' => array(
		'add' => 'add',
		'export' => 'export',
		'import' => 'import',
		'edit' => 'edit',
		'view' => 'view',
		'list' => 'list',
		'print' => 'print',
		'search' => 'search' 
	),
	'searchSettings' => array(
		'caseSensitiveSearch' => false,
		'searchableFields' => array( 
			'app_id',
			'app_name',
			'tab_label',
			'owner_name',
			'gss_url',
			'gas_script_id',
			'site_url',
			'colab_notebook_url',
			'data_table_name',
			'bpms_json',
			'ui_meta_json',
			'mermaid_flow',
			'default_sql',
			'plugin_html_name',
			'status',
			'updated_at' 
		),
		'searchSuggest' => true,
		'highlightSearchResults' => true,
		'hideDataUntilSearch' => false,
		'hideFilterUntilSearch' => false,
		'googleLikeSearchFields' => array( 
			'app_id',
			'app_name',
			'tab_label',
			'owner_name',
			'gss_url',
			'gas_script_id',
			'site_url',
			'colab_notebook_url',
			'data_table_name',
			'bpms_json',
			'ui_meta_json',
			'mermaid_flow',
			'default_sql',
			'plugin_html_name',
			'status',
			'updated_at' 
		) 
	),
	'connId' => 'conn3',
	'clickActions' => array(
		'row' => array(
			'action' => 'noaction' 
		),
		'fields' => array(
			 
		) 
	),
	'geoCoding' => array(
		'enabled' => false,
		'latField' => '',
		'lonField' => '',
		'addressFields' => array( 
			 
		) 
	),
	'whereTabs' => array( 
		 
	),
	'labels' => array(
		 
	),
	'chartSettings' => array(
		 
	),
	'dataSourceOperations' => array(
		 
	),
	'calendarSettings' => array(
		'categoryColors' => array( 
			 
		) 
	),
	'ganttSettings' => array(
		'categoryColors' => array( 
			 
		) 
	) 
);

global $runnerTableLabels;
if( mlang_getcurrentlang() === 'English' ) {
	$runnerTableLabels['myhome_app_master'] = array(
	'tableCaption' => 'Myhome App Master',
	'fieldLabels' => array(
		'app_id' => 'App Id',
		'app_name' => 'App Name',
		'tab_label' => 'Tab Label',
		'owner_name' => 'Owner Name',
		'gss_url' => 'Gss Url',
		'gas_script_id' => 'Gas Script Id',
		'site_url' => 'Site Url',
		'colab_notebook_url' => 'Colab Notebook Url',
		'data_table_name' => 'Data Table Name',
		'bpms_json' => 'Bpms Json',
		'ui_meta_json' => 'Ui Meta Json',
		'mermaid_flow' => 'Mermaid Flow',
		'default_sql' => 'Default Sql',
		'plugin_html_name' => 'Plugin Html Name',
		'status' => 'Status',
		'updated_at' => 'Updated At' 
	),
	'fieldTooltips' => array(
		'app_id' => '',
		'app_name' => '',
		'tab_label' => '',
		'owner_name' => '',
		'gss_url' => '',
		'gas_script_id' => '',
		'site_url' => '',
		'colab_notebook_url' => '',
		'data_table_name' => '',
		'bpms_json' => '',
		'ui_meta_json' => '',
		'mermaid_flow' => '',
		'default_sql' => '',
		'plugin_html_name' => '',
		'status' => '',
		'updated_at' => '' 
	),
	'fieldPlaceholders' => array(
		'app_id' => '',
		'app_name' => '',
		'tab_label' => '',
		'owner_name' => '',
		'gss_url' => '',
		'gas_script_id' => '',
		'site_url' => '',
		'colab_notebook_url' => '',
		'data_table_name' => '',
		'bpms_json' => '',
		'ui_meta_json' => '',
		'mermaid_flow' => '',
		'default_sql' => '',
		'plugin_html_name' => '',
		'status' => '',
		'updated_at' => '' 
	),
	'pageTitles' => array(
		 
	) 
);
}
?>